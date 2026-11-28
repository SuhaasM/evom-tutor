from __future__ import annotations

import os
import time
import json
import subprocess

MICROS_PER_SECOND = 1_000_000
BYTES_PER_MB = 1024 * 1024


def host_cpu_micros():
    ns = time.process_time_ns()
    return ns // 1000


def host_wall_micros():
    secs = time.perf_counter()
    return int(secs * MICROS_PER_SECOND)


def read_rss_bytes_pid(pid: int) -> int:
    path = "/proc/" + str(pid) + "/status"
    if not os.path.exists(path):
        return 0
    with open(path, "r") as fh:
        for line in fh:
            if line.startswith("VmRSS:"):
                parts = line.split()
                kb = int(parts[1])
                return kb * 1024
    return 0


def process_cpu_micros(pid: int) -> int:
    stat_path = "/proc/" + str(pid) + "/stat"
    if not os.path.exists(stat_path):
        return 0
    with open(stat_path, "r") as fh:
        content = fh.read()
    open_paren = content.index("(")
    close_paren = content.rindex(")")
    rest = content[close_paren + 2:]
    fields = rest.split()
    utime_ticks = int(fields[11])
    stime_ticks = int(fields[12])
    cutime_ticks = int(fields[13])
    cstime_ticks = int(fields[14])
    total_ticks = utime_ticks + stime_ticks + cutime_ticks + cstime_ticks
    ticks_per_sec = os.sysconf("SC_CLK_TCK")
    micros = (total_ticks * MICROS_PER_SECOND) // ticks_per_sec
    return micros


def ps_container_memory_bytes(container_name: str) -> int:
    result = subprocess.run(
        ["docker", "stats", "--no-stream", "--format", "{{.MemUsage}}", container_name],
        capture_output=True,
        text=True,
        timeout=5,
    )
    text = result.stdout.strip()
    if len(text) == 0:
        return 0
    segment = text.split(" ")[0]
    unit = ""
    number_str = ""
    for ch in segment:
        if ch.isalpha() or ch == "/":
            unit = unit + ch
        else:
            number_str = number_str + ch
    value = float(number_str)
    multiplier = 1
    if unit.startswith("MiB") or unit.startswith("MB"):
        multiplier = 1024 * 1024
    elif unit.startswith("GiB") or unit.startswith("GB"):
        multiplier = 1024 * 1024 * 1024
    elif unit.startswith("KiB") or unit.startswith("KB"):
        multiplier = 1024
    return int(value * multiplier)


def docker_inspect_memory(container_id: str) -> int:
    result = subprocess.run(
        ["docker", "inspect", "--format", "{{.MemoryStats.MaxUsage}}", container_id],
        capture_output=True,
        text=True,
        timeout=5,
    )
    value_str = result.stdout.strip()
    if len(value_str) == 0 or value_str == "0" or value_str == "<no value>":
        return 0
    return int(value_str)


def docker_inspect_cpu(container_id: str) -> int:
    result = subprocess.run(
        [
            "docker",
            "inspect",
            "--format",
            "{{.CPUStats.CPUUsage.TotalUsage}}",
            container_id,
        ],
        capture_output=True,
        text=True,
        timeout=5,
    )
    value_str = result.stdout.strip()
    if len(value_str) == 0 or value_str == "<no value>":
        return 0
    nano = int(value_str)
    return nano // 1000


def docker_wait_for_exit(container_id: str, deadline_micros: int) -> tuple[int, str]:
    start = host_wall_micros()
    status = "created"
    code = 0
    while status != "exited":
        elapsed = host_wall_micros() - start
        if elapsed > deadline_micros:
            return -1, "timeout"
        inspect = subprocess.run(
            ["docker", "inspect", "--format", "{{.State.Status}}|{{.State.ExitCode}}", container_id],
            capture_output=True,
            text=True,
            timeout=5,
        )
        parts = inspect.stdout.strip().split("|")
        status = parts[0]
        if len(parts) > 1:
            code = int(parts[1])
        time.sleep(0.05)
    return code, status


def encode_json_line(data) -> bytes:
    text = json.dumps(data)
    header = str(len(text))
    frame = header + "\n" + text + "\n"
    return frame.encode("utf-8")
