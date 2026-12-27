"""Writes the layouts and animations of the widgets (android/src/main/res). Run it after changing a number here: python strips.py

All the pictures of a film are on ONE sheet, a grid of cells, and the sheet slides behind the card. Two sheets: the one above shows the next
picture and fades in over the one below, so the movement is as smooth as the screen. A ViewFlipper made the whole home screen lay itself
out again at each picture, seen or not; these animations cost nothing while the page is out of sight, because they only advance when drawn."""
import os
RES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "android/src/main/res/")
GRID = {12: (7, 2), 20: (7, 3), 30: (4, 8)}  # pictures: columns, rows; one more cell for the picture that closes the turn. Same table in Scene.kt
TURN = 3360
A = 'xmlns:android="http://schemas.android.com/apk/res/android"'
HEAD = '<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by strips.py -->\n'
files = {}
f = lambda value: f"{value:.6f}".rstrip("0").rstrip(".")

def steps(values):
    """An interpolator that goes from its first value to its last by stairs: 0 is the first, 1 the last."""
    first, last, count = values[0], values[-1], len(values)
    assert first != last
    path = "M 0,0"
    for index, value in enumerate(values):
        level = f((value - first) / (last - first))
        path += f" L {f(index / count)},{level} L {f((index + 1) / count)},{level}"
    return path

def ramps(count):
    path = "M 0,0"
    for index in range(count): path += f" L {f(index / count)},0 L {f((index + 1) / count)},1"
    return path

for count, (columns, rows) in GRID.items():
    for layer, shift in (("under", 0), ("over", 1)):
        cells = [index + shift for index in range(count)]
        for axis, values in (("x", [cell % columns for cell in cells]), ("y", [cell // columns for cell in cells])):
            files[f"anim/widget_{layer}_{axis}{count}.xml"] = f'<pathInterpolator {A} android:pathData="{steps(values)}" />\n'
    files[f"anim/widget_ramp{count}.xml"] = f'<pathInterpolator {A} android:pathData="{ramps(count)}" />\n'

def motion(name, count, length, forever):
    columns, _ = GRID[count]
    again = 'android:repeatCount="infinite" android:repeatMode="restart"' if forever else 'android:fillAfter="true"'
    for layer, shift in (("under", 0), ("over", 1)):
        first, last = shift, count - 1 + shift
        place = lambda cell: (cell % columns, cell // columns)
        (x0, y0), (x1, y1) = place(first), place(last)
        body = f'  <translate android:fromXDelta="{-100 * x0}%" android:toXDelta="{-100 * x1}%" android:fromYDelta="0" android:toYDelta="0" android:duration="{length}" android:interpolator="@anim/widget_{layer}_x{count}" {again} />\n'
        body += f'  <translate android:fromXDelta="0" android:toXDelta="0" android:fromYDelta="{-100 * y0}%" android:toYDelta="{-100 * y1}%" android:duration="{length}" android:interpolator="@anim/widget_{layer}_y{count}" {again} />\n'
        if layer == "over": body += f'  <alpha android:fromAlpha="0" android:toAlpha="1" android:duration="{length}" android:interpolator="@anim/widget_ramp{count}" {again} />\n'
        keep = "" if forever else ' android:fillAfter="true" android:fillEnabled="true"'
        files[f"anim/widget_{name}_{layer}.xml"] = f'<set {A} android:shareInterpolator="false"{keep}>\n{body}</set>\n'
        files[f"anim/widget_{name}_{layer}_start.xml"] = f'<layoutAnimation {A} android:delay="0" android:animation="@anim/widget_{name}_{layer}" />\n'

def sheet(name, layer, count):
    columns, rows = GRID[count]
    return f'''  <FrameLayout android:layout_width="match_parent" android:layout_height="match_parent" android:clipChildren="false" android:layoutAnimation="@anim/widget_{name}_{layer}_start">
    <LinearLayout android:layout_width="match_parent" android:layout_height="match_parent" android:orientation="vertical" android:weightSum="1" android:clipChildren="false" android:baselineAligned="false">
      <LinearLayout android:layout_width="match_parent" android:layout_height="0dp" android:layout_weight="{rows}" android:orientation="horizontal" android:weightSum="1" android:clipChildren="false" android:baselineAligned="false">
        <ImageView android:id="@+id/{layer}" android:layout_width="0dp" android:layout_height="match_parent" android:layout_weight="{columns}" android:scaleType="fitXY" android:importantForAccessibility="no" />
      </LinearLayout>
    </LinearLayout>
  </FrameLayout>
'''

def card(body): return f'''{HEAD}<FrameLayout {A} android:id="@android:id/background" android:layout_width="match_parent" android:layout_height="match_parent"
  android:background="@drawable/widget_card" android:clipToOutline="true" android:contentDescription="StarScale">
{body}</FrameLayout>
'''

files["layout/widget_scene.xml"] = card('  <ImageView android:id="@+id/under" android:layout_width="match_parent" android:layout_height="match_parent" android:scaleType="fitXY" android:importantForAccessibility="no" />\n')
for count in GRID:
    motion(f"rest{count}", count, TURN, True)
    files[f"layout/widget_rest{count}.xml"] = card(sheet(f"rest{count}", "under", count) + sheet(f"rest{count}", "over", count))
# Glass lets the wallpaper through: a picture over another would darken it, so it changes without a fade.
files["layout/widget_glass20.xml"] = card(sheet("rest20", "under", 20))
for count in (20, 30):
    for pace, length in (("", 1500), ("_long", 2000)):
        motion(f"play{count}{pace}", count, length, False)
        # Twice the same layout: an animation starts when its layout is new, and a second touch may come while the first still plays.
        for twin in "ab": files[f"layout/widget_play{count}{pace}_{twin}.xml"] = card(sheet(f"play{count}{pace}", "under", count) + sheet(f"play{count}{pace}", "over", count))

for folder in ("anim", "layout"):
    os.makedirs(RES + folder, exist_ok=True)
    for old in os.listdir(RES + folder):
        if old.startswith("widget_"): os.remove(RES + folder + "/" + old)
for name, text in files.items(): open(RES + name, "w", encoding="utf-8", newline="\n").write(text)
print(len(files), "files")
