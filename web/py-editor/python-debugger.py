"""Line debugger for project Python files; never evaluates watch expressions."""
import sys as _dbg_sys
import json as _dbg_json
from pyodide.ffi import run_sync as _dbg_sync
from js import studioDebugPause as _dbg_pause

_dbg_config = {}
_dbg_mode = "continue"
_dbg_depth = 0
_dbg_enabled = False

def _dbg_name(frame):
    name = frame.f_code.co_filename
    return name[8:] if name.startswith("/studio/") else name

def _dbg_value(value, depth=0):
    # Avoid invoking user-defined repr/properties inside a suspended program.
    t = type(value)
    if t in (str, int, float, bool, type(None)):
        return repr(value)[:300]
    if t in (list, tuple, dict, set) and depth < 2:
        if t is dict:
            items = list(value.items())[:12]
            return "{" + ", ".join(_dbg_value(k, depth+1)+": "+_dbg_value(v, depth+1) for k,v in items) + (" …" if len(value)>12 else "") + "}"
        items = list(value)[:12]
        return t.__name__+"("+", ".join(_dbg_value(v, depth+1) for v in items)+(" …" if len(value)>12 else "")+")"
    return "<"+t.__name__+">"

def _dbg_frames(frame):
    frames = []
    while frame:
        name = _dbg_name(frame)
        if name in _dbg_config.get("files", []):
            frames.append((frame, name))
        frame = frame.f_back
    return frames

def _dbg_trace(frame, event, arg):
    global _dbg_mode, _dbg_depth, _dbg_enabled
    if event != "line":
        return _dbg_trace
    name = _dbg_name(frame)
    if name not in _dbg_config.get("files", []):
        return _dbg_trace
    frames = _dbg_frames(frame)
    depth = len(frames)
    hit = _dbg_enabled and frame.f_lineno in _dbg_config.get("breakpoints", {}).get(name, [])
    stepping = _dbg_mode == "into" or (_dbg_mode == "over" and depth <= _dbg_depth) or (_dbg_mode == "out" and depth < _dbg_depth)
    if hit or stepping:
        stack = [{"file": n, "line": f.f_lineno, "function": f.f_code.co_name,
                  "locals": {k: _dbg_value(v) for k,v in list(f.f_locals.items())[:80] if not k.startswith("__")}}
                 for f,n in frames[:20]]
        response = _dbg_json.loads(_dbg_sync(_dbg_pause(_dbg_json.dumps({"file":name,"line":frame.f_lineno,"stack":stack}))))
        _dbg_mode = response.get("command", "continue")
        _dbg_enabled = response.get("enabled", True)
        _dbg_depth = depth
    return _dbg_trace

def _studio_debug_start(config):
    global _dbg_config, _dbg_mode, _dbg_depth, _dbg_enabled
    _dbg_config = config
    _dbg_mode = "into" if config.get("pauseOnEntry", True) else "continue"
    _dbg_depth = 0
    _dbg_enabled = config.get("enabled", True)
    _dbg_sys.settrace(_dbg_trace)

def _studio_debug_stop():
    _dbg_sys.settrace(None)
