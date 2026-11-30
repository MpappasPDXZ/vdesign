"""Eye bolt layout for the batting cage nets. Mirrors scripts/cage-anchors-build.mjs.

Corners are shared: north and south runs include both corners; west and east runs
take interior points only. Spacing target 5 ft on centre, corner to corner.
"""
FT = 30.48
TARGET = 5 * FT
NS1_X, NS2_X = 50.165, 507.565
EW_N_Z, EW_S_Z = 40.005, 1224.835


def _run(a, b):
    n = max(1, round(abs(b - a) / TARGET))
    step = (b - a) / n
    return [a + step * k for k in range(n + 1)], abs(step)


def eyebolts():
    """Returns dict side -> list of (x, z) in cm, plus spacing in cm per axis."""
    nx, ns = _run(NS1_X, NS2_X)
    wz, ws = _run(EW_N_Z, EW_S_Z)
    return {
        "N": [(x, EW_N_Z) for x in nx],
        "S": [(x, EW_S_Z) for x in nx],
        "W": [(NS1_X, z) for z in wz[1:-1]],
        "E": [(NS2_X, z) for z in wz[1:-1]],
        "spacing_ns_cm": ns,
        "spacing_we_cm": ws,
    }


def count(eb):
    return sum(len(eb[k]) for k in "NSWE")
