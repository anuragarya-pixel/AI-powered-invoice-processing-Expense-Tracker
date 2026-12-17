"""Streamlit hosts the React component and relays only allowlisted calls to Express."""
import atexit
import base64
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys

import nodejs_wheel
import requests
import streamlit as st

ROOT = Path(__file__).resolve().parent
st.set_page_config(page_title="ExpenseIQ", page_icon="🧾", layout="wide", initial_sidebar_state="collapsed")
st.html("""<style>
[data-testid="stHeader"],[data-testid="stToolbar"],[data-testid="stDecoration"]{display:none}
[data-testid="stMainBlockContainer"]{padding:0!important;max-width:none!important}
[data-testid="stMain"]{background:#f5f7f7}
[data-testid="stVerticalBlock"]{gap:0!important}
</style>""")


@st.cache_resource
def start_service():
    folder = Path(nodejs_wheel.__file__).parent
    node = folder / ("node.exe" if os.name == "nt" else "bin/node")
    token = secrets.token_hex(32)
    env = os.environ.copy()
    try:
        for name in ["OWNER_PASSWORD", "PRIVATE_ONLY", "DATABASE_URL", "GROQ_API_KEY",
                     "GROQ_MODEL", "GEMINI_API_KEY", "GEMINI_MODEL", "AI_PROVIDER"]:
            if name in st.secrets:
                env[name] = str(st.secrets[name])
    except FileNotFoundError:
        pass
    env.update(BRIDGE_SECRET=token, PORT="0", EXPENSE_PYTHON=sys.executable)
    child = subprocess.Popen([str(node), "dist/server.cjs"], env=env, cwd=ROOT,
                             stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    atexit.register(child.terminate)
    address = child.stdout.readline().strip()
    if not re.fullmatch(r"http://127\.0\.0\.1:\d+", address):
        raise RuntimeError("Cannot start the bundled ExpenseIQ server. Check the build and Node runtime.")
    return child, address, token


def relay(message):
    method, path = message["method"], message["path"]
    if method not in {"GET", "POST", "PUT", "PATCH", "DELETE"} or not re.fullmatch(
            r"/(?:workspace(?:\?month=\d{4}-\d{2})?|session|assistant|invoices/extract|expenses(?:/\d+(?:/status)?)?|policies/\d+)", path):
        raise ValueError("Invalid action")
    child, address, token = start_service()
    if child.poll() is not None:
        start_service.clear()
        raise RuntimeError("Server stopped")
    headers = {"x-bridge": token, "x-workspace": st.session_state.workspace_id,
               "x-owner": "true" if message.get("owner") else "false"}
    body = message.get("body")
    options = {"json": body} if body is not None else {}
    if path == "/invoices/extract":
        data = body["data"]
        if len(data) > 7_000_000:
            raise ValueError("File too large")
        options = {"data": {"mode": body["mode"]},
                   "files": {"file": ("invoice", base64.b64decode(data, validate=True), body["type"])}}
    with requests.Session() as client:
        client.trust_env = False  # The service lives only on loopback.
        reply = client.request(method, address + "/api" + path, headers=headers, timeout=95,
                               allow_redirects=False, **options)
        return reply.json() if reply.content else {}


def respond():
    message = st.session_state.panel.request
    if not message or message.get("id") == st.session_state.reply.get("id"):
        return
    try:
        result = relay(message)
    except Exception:
        result = {"error": "Server unavailable. Check the app logs and retry."}
    st.session_state.reply = {"id": message["id"], "result": result}


if "workspace_id" not in st.session_state:
    st.session_state.workspace_id = secrets.token_hex(32)
    st.session_state.reply = {}

panel = st.components.v2.component(
    "expenseiq", js=(ROOT / "dist/web/app.js").read_text(encoding="utf-8")
)
panel(key="panel", data=st.session_state.reply, on_request_change=respond)

