import bpy, sys, time
s = bpy.context.scene
s.render.resolution_percentage = 50
out = sys.argv[sys.argv.index("--") + 1]
for sec in [1.0, 6.5, 13.5, 18.4, 21.5, 27.0]:
    s.frame_set(int(round(sec * 30)) + 1)
    t = time.time()
    s.render.filepath = f"{out}/t-{sec}.png"
    bpy.ops.render.render(write_still=True)
    print("RENDERED", sec, round(time.time() - t, 2), "s")
