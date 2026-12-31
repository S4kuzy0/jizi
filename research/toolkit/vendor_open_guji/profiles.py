"""Selected functions from open-guji/open-guji-cv, Apache-2.0. See LICENSE and SOURCE.
Adaptation: isolated NumPy-only functions; OpenCV/unused portions removed; functions and docstrings unchanged.
"""
from __future__ import annotations
import numpy as np

def column_profile(warped_gray: np.ndarray, ink_threshold: int = 128) -> np.ndarray:
    """矫正图**沿竖直方向的投影**：长度 = 图宽，每个 x 上的墨占比（0~1）。

    这是 `char-segmentation/column-warp` 金标的核心量——矫正对了的话，这条
    曲线两端应该是空白（界行已清除），中间是字身墨；矫正歪了的话，界行
    残留会从"又窄又高的尖峰"摊成"又宽又矮的鼓包"（一条直线歪了 δ px 就在
    投影上抹开 δ px），所以曲线的形状本身也是残余倾斜的读数。
    """
    return (warped_gray < ink_threshold).astype(np.float64).mean(axis=0)

def column_row_profile(warped_gray: np.ndarray, band: tuple[int, int] | None = None,
                        ink_threshold: int = 128) -> np.ndarray:
    """矫正图**沿水平方向的投影**：长度 = 图高，每个 y 上的墨占比（0~1）。

    `band` 是 `column_text_band` 给的文字带 —— **必须先把两侧界行排除掉再算**，
    否则界行贯穿整列、每一行都带着 0.03~0.06 的底噪，"归不归零"这个判据就废了。
    默认按整幅算，只在调用方已经把界行抹白之后才应该这么用。
    """
    lo, hi = band if band is not None else (0, warped_gray.shape[1])
    return (warped_gray[:, lo:hi] < ink_threshold).astype(np.float64).mean(axis=1)

def _row_runs(mask: np.ndarray, join: int = 1) -> list[tuple[int, int]]:
    """布尔行掩码里的连续段 [a, b]（止含），相隔 ≤ join 行的并成一段。"""
    idx = np.flatnonzero(mask)
    if idx.size == 0:
        return []
    out = []
    a = b = int(idx[0])
    for y in idx[1:]:
        y = int(y)
        if y - b - 1 <= join:
            b = y
        else:
            out.append((a, b))
            a = b = y
    out.append((a, b))
    return out
