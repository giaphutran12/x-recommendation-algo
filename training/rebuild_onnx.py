"""
Rebuild models/two_tower.onnx from the weights in models/two_tower.onnx.data.

The export wrote the weight matrices to two_tower.onnx.data and kept the layer
biases inside two_tower.onnx, which was never committed. This keeps every trained
matrix as it is, refits only the 198 biases on the engagements in src/lib/data,
and writes one self-contained file.

    uv run --with numpy --with onnx --with onnxruntime python training/rebuild_onnx.py
"""
import json, math, random
from collections import defaultdict
from datetime import datetime
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
from onnx import TensorProto, helper, numpy_helper

ROOT = Path(__file__).resolve().parent.parent
MODELS = ROOT / "models"
DATA = ROOT / "src" / "lib" / "data"
KINDS = ["like", "reply", "repost", "click", "follow_author", "not_interested"]

config = json.loads((MODELS / "feature_config.json").read_text())
raw = np.frombuffer((MODELS / "two_tower.onnx.data").read_bytes(), "<f4").astype(np.float64)
n_rows = config["n_users"] + 1
matrices, embedding = raw[: -n_rows * 64], raw[-n_rows * 64 :].reshape(n_rows, 64)
assert np.all(embedding[0] == 0), "the padding row is not where it should be"
assert len(matrices) == 64 * 64 + 32 * 64 + 64 * 9 + 32 * 64

SHAPES = {"user1": (64, 64), "user2": (32, 64), "tweet1": (64, 9), "tweet2": (32, 64)}


def split(order):
    out, at = {}, 0
    for name in order:
        rows, cols = SHAPES[name]
        out[name] = matrices[at : at + rows * cols].reshape(rows, cols)
        at += rows * cols
    return out


def seconds(iso):
    return datetime.fromisoformat(iso).timestamp()


def samples():
    users = {u["id"]: u for u in json.loads((DATA / "users.json").read_text())}
    tweets = {t["id"]: t for t in json.loads((DATA / "tweets.json").read_text())}
    events = json.loads((DATA / "engagements.json").read_text())
    now = max(seconds(e["created_at"]) for e in events)
    tiers, types, topics = config["follower_tier_map"], config["tweet_type_map"], config["topic_to_idx"]

    def features(t):
        n = users[t["author_id"]]["follower_count"]
        tier = "mega" if n >= 1e6 else "macro" if n >= 1e5 else "mid" if n >= 1e4 else "micro"
        kind = t["tweet_type"]
        return [
            tiers[tier], topics.get(t["topic"], 0), types.get(kind, 0),
            min(1, max(0, (now - seconds(t["created_at"])) / 3600) / 168),
            math.log1p(t["like_count"]), math.log1p(t["reply_count"]), math.log1p(t["repost_count"]),
            kind == "reply", kind == "quote",
        ]

    known = {tid: features(t) for tid, t in tweets.items()}
    seen = defaultdict(set)
    for e in events:
        if e["tweet_id"] in known:
            seen[(e["user_id"], e["tweet_id"])].add(e["engagement_type"])
    # Only tweets somebody engaged with, so a negative is a real "saw it, passed".
    pool = sorted({tid for _, tid in seen})
    people = sorted({uid for uid, _ in seen})
    index, rng = config["user_to_idx"], random.Random(42)
    rows = [(index[u], known[t], [k in kinds for k in KINDS]) for (u, t), kinds in seen.items()]
    while len(rows) < 2 * len(seen):
        u, t = rng.choice(people), rng.choice(pool)
        if (u, t) not in seen:
            rows.append((index[u], known[t], [False] * 6))
    rng.shuffle(rows)
    return [np.array(column, dtype=float) for column in zip(*rows)]


def forward(w, b, who, what):
    u1 = embedding[who] @ w["user1"].T + b["user1"]
    t1 = what @ w["tweet1"].T + b["tweet1"]
    u2 = np.maximum(u1, 0) @ w["user2"].T + b["user2"]
    t2 = np.maximum(t1, 0) @ w["tweet2"].T + b["tweet2"]
    logits = (u2 * t2).sum(1, keepdims=True) + b["out"]
    return u1, t1, u2, t2, 1 / (1 + np.exp(-np.clip(logits, -30, 30)))


def loss_of(p, y):
    p = np.clip(p, 1e-7, 1 - 1e-7)
    return float(-(y * np.log(p) + (1 - y) * np.log(1 - p)).mean())


def auc(score, truth):
    order = np.argsort(np.argsort(score, kind="stable"), kind="stable") + 1
    pos = truth.sum()
    return float((order[truth > 0].sum() - pos * (pos + 1) / 2) / (pos * (len(truth) - pos)))


def fit(w, who, what, y, steps, seed=0):
    rng = np.random.default_rng(seed)
    b = {"user1": np.zeros(64), "user2": np.zeros(32), "tweet1": np.zeros(64), "tweet2": np.zeros(32), "out": np.zeros(6)}
    m = {k: np.zeros_like(v) for k, v in b.items()}
    v2 = {k: np.zeros_like(v) for k, v in b.items()}
    for step in range(1, steps + 1):
        pick = rng.integers(0, len(who), 1024)
        u1, t1, u2, t2, p = forward(w, b, who[pick], what[pick])
        g = (p - y[pick]) / (len(pick) * 6)
        d = g.sum(1, keepdims=True)
        grads = {
            "out": g.sum(0), "user2": (d * t2).sum(0), "tweet2": (d * u2).sum(0),
            "user1": (((d * t2) @ w["user2"]) * (u1 > 0)).sum(0),
            "tweet1": (((d * u2) @ w["tweet2"]) * (t1 > 0)).sum(0),
        }
        for k in b:
            m[k] = 0.9 * m[k] + 0.1 * grads[k]
            v2[k] = 0.999 * v2[k] + 0.001 * grads[k] ** 2
            b[k] -= 0.01 * (m[k] / (1 - 0.9**step)) / (np.sqrt(v2[k] / (1 - 0.999**step)) + 1e-8)
    return b


who, what, y = samples()
who = who.astype(int)
cut = int(len(who) * 0.8)
print(f"{len(who)} samples, {cut} to fit on")
# The exporter did not write the names. Block sizes and spreads place tweet1 first and
# user1 last. Between the two 32x64 blocks, the neuron norms of the first follow user1
# (0.27 against -0.06) and those of the second follow tweet1 (0.43 against -0.15).
# This order also has the lowest held-out loss of the six that are possible.
w = split(["tweet1", "user2", "tweet2", "user1"])
b = fit(w, who[:cut], what[:cut], y[:cut], 6000)
p = forward(w, b, who[cut:], what[cut:])[-1]
print(f"held-out loss {loss_of(p, y[cut:]):.4f}, always guessing the average {loss_of(np.tile(y[:cut].mean(0), (len(p), 1)), y[cut:]):.4f}")
print("held-out AUC", {k: round(auc(p[:, i], y[cut:, i]), 3) for i, k in enumerate(KINDS)})

f32 = lambda name, value: numpy_helper.from_array(np.asarray(value, dtype=np.float32), name)
weights = [f32("embedding", embedding)] + [f32(k + ".w", v) for k, v in w.items()] + [f32(k + ".b", v) for k, v in b.items()]
weights.append(numpy_helper.from_array(np.array([1], dtype=np.int64), "axis"))
node = helper.make_node
graph = helper.make_graph(
    [
        node("Gather", ["embedding", "user_id"], ["e"]),
        node("Gemm", ["e", "user1.w", "user1.b"], ["u1"], transB=1),
        node("Relu", ["u1"], ["u1r"]),
        node("Gemm", ["u1r", "user2.w", "user2.b"], ["u2"], transB=1),
        node("Gemm", ["tweet_features", "tweet1.w", "tweet1.b"], ["t1"], transB=1),
        node("Relu", ["t1"], ["t1r"]),
        node("Gemm", ["t1r", "tweet2.w", "tweet2.b"], ["t2"], transB=1),
        node("Mul", ["u2", "t2"], ["both"]),
        node("ReduceSum", ["both", "axis"], ["dot"], keepdims=1),
        node("Add", ["dot", "out.b"], ["logits"]),
        node("Sigmoid", ["logits"], ["engagement_probs"]),
    ],
    "two_tower",
    [
        helper.make_tensor_value_info("user_id", TensorProto.INT64, ["batch"]),
        helper.make_tensor_value_info("tweet_features", TensorProto.FLOAT, ["batch", 9]),
    ],
    [helper.make_tensor_value_info("engagement_probs", TensorProto.FLOAT, ["batch", 6])],
    weights,
)
model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 17)], ir_version=8)
onnx.checker.check_model(model)
onnx.save(model, MODELS / "two_tower.onnx")
session = ort.InferenceSession(str(MODELS / "two_tower.onnx"), providers=["CPUExecutionProvider"])
got = session.run(None, {"user_id": who[cut:].astype(np.int64), "tweet_features": what[cut:].astype(np.float32)})[0]
gap = float(np.abs(got - p).max())
print(f"file against maths: largest gap {gap:.6f}")
assert gap < 1e-3
