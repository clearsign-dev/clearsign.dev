"""Two records in registration. Render original geometry with Blender Cycles.

Requires the official bpy module, no add-ons, font downloads, video footage or HDRIs.
The 6.5 second loop omits the duplicate endpoint.
"""
import argparse
import math
from pathlib import Path

import bpy
from mathutils import Vector

args = argparse.ArgumentParser()
args.add_argument("directory", type=Path)
args.add_argument("--frames", default="0")
args.add_argument("--width", type=int, default=1280)
args.add_argument("--samples", type=int, default=16)
args.add_argument("--cores", type=int, default=6)
args.add_argument("--scene", action="store_true")
args.add_argument("--metal", action="store_true", help="Use an available Apple GPU")
args.add_argument("--fps", choices=(24, 30, 60), type=int, default=24)
args.add_argument("--resume", action="store_true")
args.add_argument("--detail", action="store_true", help="Close-up camera, 16:9 output")
opt = args.parse_args()
directory = opt.directory.resolve()
directory.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
if opt.metal:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.refresh_devices()
    devices = [device for device in prefs.devices if device.type == "METAL"]
    if not devices:
        raise RuntimeError("Metal device unavailable")
    for device in prefs.devices:
        device.use = device.type == "METAL"
    scene.cycles.device = "GPU"
scene.cycles.samples = opt.samples
scene.cycles.max_bounces = 9
scene.cycles.diffuse_bounces = 1
scene.cycles.glossy_bounces = 5
scene.cycles.transmission_bounces = 7
scene.cycles.use_denoising = True
scene.cycles.sample_clamp_indirect = 3.0
scene.render.threads_mode = "FIXED"
scene.render.threads = opt.cores
scene.render.resolution_x = opt.width
scene.render.resolution_y = opt.width * (9 if opt.detail else 13) // 16
scene.render.resolution_percentage = 100
scene.render.fps = opt.fps
duration = (13 * opt.fps) // 2
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.use_persistent_data = True
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("Studio black")
scene.world.color = (0,0,0)
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0,0,0,1)
scene.view_settings.exposure = -.45
tau, rad = math.tau, math.radians

def material(label, color, metal=0, rough=.2, glow=None, transmission=0):
    m = bpy.data.materials.new(label)
    n = m.node_tree.nodes.get("Principled BSDF")
    n.inputs["Base Color"].default_value = (*color, 1.)
    n.inputs["Metallic"].default_value = metal
    n.inputs["Roughness"].default_value = rough
    n.inputs["Transmission Weight"].default_value = transmission
    if glow:
        n.inputs["Emission Color"].default_value = (*glow[:3], 1.)
        n.inputs["Emission Strength"].default_value = glow[-1]
    return m

metal = material("Satin palladium", (.53,.62,.71), .98, .29)
black = material("Graphite ceramic", (.046,.059,.074), .68, .285)
dark = material("Oxide", (.013,.018,.026), .25, .36)
aluminium = material("Diamond polished chamfer", (.73,.76,.81), 1, .115)
glass = material("Blue crystal", (.12,.76,.96), .045,.055, (.005,.24,.45,.1), .945)
ink = material("Laser etch", (.002,.006,.008), .22, .51)
ice = material("Porcelain", (.66,.84,.96), .22,.2, (.65,.86,1,.34))
cyan = material("Light pipe", (.0,.34,.69), .25,.15, (.0,.585,1,2.55))
caution = material("Mismatch", (1,.245,.016), .12,.21, (1,.06,0,1.2))
# Extremely fine variations in the satin finish catch the studio reflections.
tree = metal.node_tree
noise = tree.nodes.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value = 610
noise.inputs["Detail"].default_value = 2.2
bump = tree.nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = .14
bump.inputs["Distance"].default_value = .004
tree.links.new(noise.outputs[0], bump.inputs["Height"])
tree.links.new(bump.outputs[0],tree.nodes.get("Principled BSDF").inputs["Normal"])

def rig(label, parent=None):
    o = bpy.data.objects.new(label, None)
    scene.collection.objects.link(o)
    o.parent = parent
    return o

assembly = rig("Optical axis")
intent = rig("Reference", assembly)
request = rig("Proposal", assembly)
reticle = rig("Inspection plane", assembly)

def geometry(label, verts, faces, surface, parent, radius=0, smooth=False):
    m = bpy.data.meshes.new(label)
    m.from_pydata(verts, [], faces)
    m.update()
    ob = bpy.data.objects.new(label, m)
    scene.collection.objects.link(ob)
    ob.parent = parent
    ob.data.materials.append(surface)
    if smooth:
        for p in m.polygons:
            p.use_smooth = True
    if radius:
        bevel = ob.modifiers.new("Edge highlights","BEVEL")
        bevel.width = radius
        bevel.segments = 4
        bevel.harden_normals = True
        bevel.limit_method = "ANGLE"
        bevel.angle_limit = rad(22)
        wn = ob.modifiers.new("Machined faces","WEIGHTED_NORMAL")
        wn.keep_sharp = True
    return ob

def xy(radius,theta,z):
    return radius*math.cos(theta), radius*math.sin(theta), z

def ring(parent, label, inner, outer, z, thickness, surface, bevel=.008,
         start=0, span=360, resolution=320):
    n = max(2, int(resolution * span / 360))
    closed = span == 360
    verts = []
    faces = []
    for i in range(n + int(not closed)):
        a = rad(start + i*span/n)
        for r, d in [(inner,-1),(outer,-1),(outer,1),(inner,1)]:
            verts.append(xy(r,a,z+d*thickness/2))
    for i in range(n):
        for j in range(4):
            k = (j+1)%4
            faces.append((i*4+j, (i*4+j+4)%len(verts), (i*4+k+4)%len(verts), i*4+k))
    if not closed:
        faces.extend([(0,1,2,3), (4*n+3,4*n+2,4*n+1,4*n)])
    return geometry(label, verts, faces, surface, parent, bevel, True)

def markings(parent,label,r,z,rows,surface):
    verts, faces = [], []
    for degree, length, width in rows:
        a = rad(degree)
        k = len(verts)
        for d, t in [(r-length,-1),(r,-1),(r,1),(r-length,1)]:
            x,y,z0 = xy(d,a,z)
            verts.append((x-math.sin(a)*t*width/2,y+math.cos(a)*t*width/2,z0))
        faces.append((k,k+1,k+2,k+3))
    return geometry(label,verts,faces,surface,parent)

def ticks(count,unit,main,sub,tiny):
    return [(i*360/count, main if i%unit==0 else sub if i%(unit//2)==0 else tiny,
             .013 if i%unit==0 else .0065) for i in range(count)]

def legend(parent, value, r, a, z, size, surface):
    font = bpy.data.curves.new("Inscription", type="FONT")
    font.body = value
    font.size = size
    font.space_character = 1.14
    font.align_x, font.align_y = "CENTER","CENTER"
    font.resolution_u = 6
    ob = bpy.data.objects.new(value,font)
    scene.collection.objects.link(ob)
    ob.parent = parent
    ob.location = xy(r,rad(a),z)
    ob.rotation_euler.z = rad(a-90)
    ob.data.materials.append(surface)

# The front dial has an independently indexed scale, a polished inner lip and bevels.
ring(intent,"Outer band",1.345,1.85,0,.245,metal,.044)
ring(intent,"Diamond edge",1.81,1.856,-.086,.021,aluminium,.005)
ring(intent,"Scale",1.417,1.768,.119,.018,metal,.006)
ring(intent,"Inlaid hairline",1.794,1.8,.123,.002,dark,.0004)
ring(intent,"Chamfer",1.329,1.404,.108,.046,aluminium,.016)
ring(intent,"Inner ridge",1.276,1.347,.004,.185,black,.015)
ring(intent,"Inner glint",1.261,1.283,.028,.063,aluminium,.009)
ring(intent,"Outer seam",1.844,1.855,-.034,.018,dark,.004)
ring(intent,"Index edge",1.279,1.327,.097,.009,cyan,.002)
markings(intent,"Micro-scale",1.792,.124,ticks(360,10,.023,.018,.013),ink)
markings(intent,"Etched graduations",1.751,.129,ticks(180,10,.173,.098,.057),ink)
for i in range(12):
    a = 90-i*30
    legend(intent,str(i*30).zfill(3),1.495,a,.129,.081,ink)
ring(intent,"Collar",1.354,1.795,-.174,.117,black,.021)
ring(intent,"Secondary collar",1.37,1.766,-.24,.022,aluminium,.007)
ring(intent,"Reference crystal",1.31,1.701,-.325,.154,glass,.028)
ring(intent,"Rim light",1.604,1.62,-.395,.028,cyan,.007)
for i in range(3):
    ring(intent,"Zero registration",1.64,1.814,.130,.006,
         caution if i==0 else ink,.002,start=88.8+120*i,span=2.4)

# A luminous layer between the scales exposes the difference between them.
ring(reticle,"Glass carrier",1.08,1.714,0,.093,glass,.023)
ring(reticle,"Capillary",1.169,1.18,0,.096,cyan,.005)
ring(reticle,"Calliper",1.57,1.58,0,.095,cyan,.003)
ring(reticle,"Crystal lip",1.699,1.724,.004,.052,glass,.01)
markings(reticle,"Optical marks",1.55,.048,ticks(120,10,.253,.17,.09),cyan)
for i in range(3):
    ring(reticle,"Fiducial",1.085,1.117,.049,.006,
         caution if i==0 else ice,.002,start=86+120*i,span=8)

# The rear dial uses a complementary ceramic finish and a fine knurl.
ring(request,"Proposal bezel",1.17,1.836,0,.285,black,.042)
ring(request,"Proposal inlay",1.275,1.715,.136,.031,black,.01)
ring(request,"Mantle",1.725,1.807,.12,.05,aluminium,.013)
ring(request,"Objective lens",1.13,1.64,.2,.102,glass,.022)
ring(request,"Light guide",1.33,1.365,.157,.016,cyan,.004)
ring(request,"Fresnel edge",1.428,1.455,.158,.012,aluminium,.003)
ring(request,"Engraved ring",1.501,1.532,.158,.012,cyan,.003)
ring(request,"Central bevel",1.123,1.19,.006,.193,aluminium,.023)
ring(request,"Black baffle",1.013,1.143,0,.169,black,.022)
ring(request,"Projection circle",1.016,1.027,.073,.014,cyan,.004)
ring(request,"Back bevel",1.677,1.82,-.151,.068,metal,.02)
ring(request,"Groove",1.826,1.842,-.066,.03,aluminium,.009)
ring(request,"Groove",1.83,1.842,.063,.016,aluminium,.003)
markings(request,"Second scale",1.701,.153,ticks(180,10,.175,.1,.064),ice)
for i in range(36):
    ring(request,"Edge teeth",1.813,1.847,0,.09,metal,.005,start=i*10,span=8.4)
for i in range(3):
    ring(request,"Marker",1.3,1.736,.161,.02,
         caution if i==0 else ice,.005,start=89+120*i,span=2)

def aim(obj, xyz):
    obj.rotation_euler = (Vector(xyz) - obj.location).to_track_quat("-Z","Y").to_euler()

def strip(name, pos, width, height, power, color, target=(0,0,0)):
    light = bpy.data.lights.new(name,"AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = width, height
    light.energy, light.color = power, color
    o = bpy.data.objects.new(name,light)
    scene.collection.objects.link(o)
    o.location = pos
    aim(o,target)
    return o

strip("Upper softbox",(-4,4,3),1.25,4.85,560,(.83,.905,1))
strip("Grazing rim",(2,3,-2),4,.26,395,(.6,.87,1))
strip("Edge",(-3,-4,-1),4.3,.47,395,(.69,.79,1))
strip("Inner bounce",(4,-2,-3),3,.46,510,(.0,.24,1))
strip("Vertical reflector",(-6,-.5,-2),.65,6,160,(1,.94,.875))
strip("Key",(6,1.5,4),.33,3.5,310,(.93,.97,1))
strip("Edge wash",(1,-.5,-4.5),2,.25,60,(.07,.7,1))
strip("Underlight",(1,-4,4),1.2,2,70,(.69,.82,1))
camera = bpy.data.objects.new("Long lens",bpy.data.cameras.new("Camera"))
scene.collection.objects.link(camera)
scene.camera = camera
camera.location = (0,0,13.6)
camera.data.lens = 76
aim(camera,(0,0,0))

def pose(index):
    a = index/duration*tau
    spread = (1+math.cos(a))*.5
    spread = spread*spread*(3-2*spread)
    assembly.rotation_euler = (rad(4*math.sin(a)),rad(-41+10*math.sin(a-.25)),rad(16+3*math.cos(a)))
    intent.location.z = .467+1.069*spread
    request.location.z = -.339-1.27*spread
    intent.rotation_euler.z = rad(-45*spread)
    reticle.rotation_euler.z = rad(72*spread)
    request.rotation_euler.z = rad(26*spread)
    if opt.detail:
        # Track across the engraved rim before revealing the inspection plane.
        camera.location = (1.45 - 2.15*math.sin(a), 2.04*math.cos(a), 6.7 + 2.3*(1-math.cos(a)))
        aim(camera,(.36*math.sin(a),1.44*math.cos(a),.88))
    if opt.scene:
        for ob in (assembly,intent,reticle,request,camera):
            ob.keyframe_insert(data_path="location",frame=index)
            ob.keyframe_insert(data_path="rotation_euler",frame=index)

if opt.scene:
    for i in range(duration+1):
        pose(i)
    scene.frame_start = 0
    scene.frame_end = duration-1
    scene.frame_set(0)
    bpy.ops.wm.save_as_mainfile(filepath=str(directory / "registration.blend"))
frames = range(duration) if opt.frames == "all" else map(int,opt.frames.split(","))
for index in frames:
    # A saved scene has actions. Cycles evaluates their current frame at render time.
    if opt.scene:
        scene.frame_set(index)
    else:
        pose(index)
    scene.render.filepath = str(directory / f"dial-{index:03d}.png")
    if opt.resume and Path(scene.render.filepath).is_file():
        continue
    bpy.ops.render.render(write_still=True)
