"""Build the Floodgate district and render a browser-ready backdrop with Blender 4.3.
blender -b -t 4 -P scripts/render-floodgate.py -- 1920 public/assets/realms/floodgate.webp
"""
import bpy
import random
import sys
from math import pi, sin, cos
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

width, output = sys.argv[sys.argv.index('--') + 1:]
random.seed(849)
rand = random.uniform
pick = random.choice
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 4 if int(width) <= 1200 else 9
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 2
scene.cycles.diffuse_bounces = 0
scene.cycles.glossy_bounces = 1
scene.render.resolution_x = int(width)
scene.render.resolution_y = int(width)//2
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 88
scene.render.filepath = output
scene.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.object.camera_add(location=(112,-562,167))
cam = scene.camera = bpy.context.object
cam.rotation_euler = (Vector((0,0,29))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens = 39
cam.data.clip_end = 10000
bpy.context.view_layer.update()

# A low winter sun beyond the river, cool light from the open sky.
bpy.ops.object.light_add(type='SUN')
sun = bpy.context.object
sun.rotation_euler = Vector((.42,-1,-.23)).to_track_quat('-Z','Y').to_euler()
sun.data.energy = 2.2
sun.data.color = (1,.35,.12)
sun.data.angle = .145
sky = scene.world = bpy.data.worlds.new('Dusk')
sky.use_nodes = True
sky.node_tree.nodes['Background'].inputs['Color'].default_value = (.13,.24,.40,1)

# Material shaders mix in aerial perspective according to the optical distance.
materials = []
def paint(name, color, power=0, gloss=.54):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    surface = nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value = (*color,1)
    surface.inputs['Roughness'].default_value = gloss
    if power:
        surface.inputs['Emission Color'].default_value = (*color,1)
        surface.inputs['Emission Strength'].default_value = power
        mat.cycles.emission_sampling = 'NONE'
    if name == 'water':
        xyz = nodes.new('ShaderNodeTexCoord')
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = .55
        noise.inputs['Detail'].default_value = 4
        normal = nodes.new('ShaderNodeBump')
        normal.inputs['Strength'].default_value = .65
        normal.inputs['Distance'].default_value = .15
        link(xyz.outputs['Object'],noise.inputs['Vector'])
        link(noise.outputs['Fac'],normal.inputs['Height'])
        link(normal.outputs[0],surface.inputs['Normal'])
        surface.inputs['Metallic'].default_value = .55
    depth = nodes.new('ShaderNodeCameraData')
    mist = nodes.new('ShaderNodeValToRGB')
    ramp = mist.color_ramp
    ramp.elements[0].position = .17
    ramp.elements[1].position = .94
    for distance, opacity in [(.24,.02),(.32,.095),(.44,.44),(.6,.74)]:
        ramp.elements.new(distance).color = (opacity,opacity,opacity,1)
    scale = nodes.new('ShaderNodeMath')
    scale.operation = 'MULTIPLY'
    scale.inputs[1].default_value = 1/2000
    link(depth.outputs['View Z Depth'],scale.inputs[0])
    link(scale.outputs[0],mist.inputs[0])
    fog = nodes.new('ShaderNodeEmission')
    fog.inputs[0].default_value = (.065,.143,.21,1)
    # The light catches mist at the river bend, with breaks along the rooftops.
    geom = nodes.new('ShaderNodeNewGeometry')
    radius = nodes.new('ShaderNodeVectorMath')
    radius.operation = 'DISTANCE'
    radius.inputs[1].default_value = (-202,820,100)
    horizon = nodes.new('ShaderNodeVectorMath')
    horizon.operation = 'MINIMUM'
    horizon.inputs[1].default_value = (5000,840,5000)
    link(geom.outputs['Position'],horizon.inputs[0])
    link(horizon.outputs[0],radius.inputs[0])
    fade = nodes.new('ShaderNodeMapRange')
    fade.inputs['From Max'].default_value = 680
    link(radius.outputs['Value'],fade.inputs[0])
    sunset = nodes.new('ShaderNodeValToRGB')
    colors = sunset.color_ramp
    colors.interpolation = 'EASE'
    colors.elements[0].color = (2.1,.74,.24,1)
    colors.elements.new(.3).color = (.58,.25,.124,1)
    colors.elements.new(.62).color = (.14,.128,.16,1)
    colors.elements[3].color = (.046,.105,.18,1)
    link(fade.outputs[0],sunset.inputs[0])
    link(sunset.outputs[0],fog.inputs[0])
    mix = nodes.new('ShaderNodeMixShader')
    link(mist.outputs[0],mix.inputs[0])
    link(surface.outputs[0],mix.inputs[1])
    link(fog.outputs[0],mix.inputs[2])
    link(mix.outputs[0],nodes['Material Output'].inputs[0])
    materials.append(mat)
    return len(materials)-1

steel = paint('steel',(.047,.062,.076))
dark = paint('gunmetal',(.013,.022,.032))
concrete = paint('concrete',(.19,.186,.178))
rust = paint('oxide',(.43,.089,.018))
glass = paint('facade',(.035,.070,.092),gloss=.24)
water = paint('water',(.02,.074,.10),gloss=.17)
gold = paint('sodium',(1,.27,.033),12)
white = paint('floodlight',(1,.78,.55),7)
red = paint('warning',(1,.025,.01),20)
windows = [paint('window',c,e) for c,e in [((1,.44,.12),3),((.5,.74,.89),.78),((1,.69,.36),.65)]]

# Batch all geometry into one mesh. Units are metres, Z is height above water.
verts, faces, slots = [], [], []
square = [(1,1),(-1,1),(-1,-1),(1,-1)]
def prism(bottom, top, mat):
    n = len(bottom)
    start = len(verts)
    verts.extend(bottom)
    verts.extend(top)
    faces.extend([tuple(reversed(range(start,start+n))),tuple(range(start+n,start+2*n))])
    for i in range(start,start+n):
        j = start + (i+1-start)%n
        faces.append((i,j,j+n,i+n))
    slots.extend([mat]*(2+n))

def box(x,y,z,w,d,h,mat):
    def level(height):
        return [(x+i*w/2,y+j*d/2,height) for i,j in square]
    prism(level(z),level(z+h),mat)

def beam(a,b,r,mat):
    axis = (Vector(b)-Vector(a)).normalized()
    v = axis.orthogonal().normalized()*r
    u = v.cross(axis)
    def end(origin):
        return [Vector(origin)+u*i+v*j for i,j in square]
    prism(end(a),end(b),mat)

def tank(x,y,z,r,h,mat):
    def ring(base):
        return [(x+r*cos(i*pi/12),y+r*sin(i*pi/12),base) for i in range(24)]
    prism(ring(z),ring(z+h),mat)

def lamp(x,y,z,mat=gold,size=.42):
    box(x,y,z,size,size,size,mat)

box(0,1200,-2,5000,5000,2,water)

# Suspension bridge. Paired stepped piers support a service deck and two cable planes.
box(0,0,31,680,21,2,steel)
box(0,0,33,680,1,.6,concrete)
for side in (-1,1):
    x = side*104
    box(x,0,-1,21,52,8,concrete)
    box(x,0,7,17,48,3,steel)
    for y in (-15,15):
        for base,w,h in [(10,11,25),(35,8,42),(77,6,48)]:
            box(x,y,base,w,w,h,rust)
            for dx in (-1,1):
                box(x+dx*w*.43,y-w*.5,base,w*.14,.6,h,steel)
            box(x,y,base+h-1,w+1,w+1,1.5,dark)
        box(x,y,125,4,4,3,rust)
        lamp(x,y,128,red,1.3)
        for z in (36,76,123):
            box(x,y-4,z,5,.35,.4,white)
        box(x,y-4.25,38,.28,.35,85,gold)
        box(x+3.9,y,38,.3,.2,83,gold)
        for z in range(40,126,8):
            box(x,y-4.6,z,3,.55,1.1,dark)
            box(x+4.1,y,z,.55,3,1.1,dark)
    for z in (24,72,96,118):
        box(x,0,z,6,30,5,rust)
        for h in (z,z+4):
            box(x+3,0,h,.3,32,.45,steel)
    for a in range(2):
        box(side*(180+a*76),0,0,8,20,31,concrete)
    for y in (-11,11):
        def cable(t):
            z = 44 + 80*(t/104)**2 if t<104 else 33+91*((258-t)/154)**2
            return (side*t,y,z)
        for i in range(0,256,4):
            beam(cable(i),cable(i+4),.48,dark)
            beam((side*i,y,33),cable(i),.12,steel)
            if i%4==0:
                lamp(*cable(i),gold,.63)
        for z in (26,30,34):
            box(0,y,z,600,.5,.55,steel)
        for i in range(0,300,6):
            beam((side*i,y,26),(side*(i+3),y,31),.35,steel)
            beam((side*(i+3),y,31),(side*(i+6),y,26),.35,steel)
            lamp(side*i,y,34,gold,.82)
        for i in range(0,300,18):
            box(side*i,y,33,.2,.2,5,steel)
            lamp(side*i,y,38,white,.7)
    for i in range(45):
        x = side*rand(0,255)
        y = pick([-7,-3,3,7])
        box(x,y,33,3,1.7,1.3,pick([steel,dark,concrete]))
        lamp(x+1.5,y,33.5,red if y>0 else white,.45)

# Flood control gates with hoists, shield walls, access catwalks and twin pump works.
for i in range(-4,5):
    x = i*30
    box(x,-153,-2,8,36,17,concrete)
    box(x,-149,15,11,25,6,steel)
    box(x,-149,21,12,26,.8,concrete)
    box(x,-162,16,7,.5,.75,gold)
    for sign in (-1,1):
        box(x+sign*3,-171,2,.45,.5,12,gold)
    lamp(x,-158,22,red,.8)
    for j in range(-3,4):
        box(x+j,-162,18,.5,.3,2,dark)
    if i==4: break
    box(x+15,-152,-1,23,8,14,steel)
    for k in range(4):
        box(x+15,-157,2+3*k,23,1,1,dark)
    for k in range(1,6):
        box(x+k*5,-158,0,.5,1,14,concrete)
    box(x+15,-151,14,30,3,.8,steel)
    for k in range(6):
        lamp(x+5*k,-153,15,white)
for side in (-1,1):
    box(side*360,400,-2,456,1360,9,steel)
    box(side*133,400,7,6,1360,1.5,concrete)
    for y in range(-300,770,8):
        box(side*130,y,0,1,2,8,dark)
        lamp(side*130,y,8,gold,.8)
    for y in (-125,-162,-199):
        for x in (161,199):
            tank(side*x,y,7,15,16,concrete)
            for z in (9,19,23):
                tank(side*x,y,z,15.4,.55,steel)
            tank(side*x,y,24,7,1,dark)
            lamp(side*x,y,25,red)
            for k in range(8):
                t = pi*k/4
                lamp(side*x+14*cos(t),y+14*sin(t),24,gold,.54)
    for x in range(140,222,3):
        box(side*x,-147,8,1.7,44,1.6,rust)
    for x in (222,232):
        tank(side*x,-120,7,3,60,steel)
        for z in (40,52,64):
            tank(side*x,-120,z,3.1,3,rust)
        lamp(side*x,-120,67,red,.9)

# Different setbacks, window rhythms and service roofs give the two banks a skyline.
def tower(x,y,w,d,h):
    facade = pick([glass,steel,dark,concrete])
    box(x,y,7,w,d,h,facade)
    roof = 7+h
    box(x,y,roof,w+1,d+1,1,steel)
    box(x,y,roof+1,w*.7,d*.6,rand(2,6),dark)
    if h>80:
        box(x,y,roof,1,1,16,steel)
        lamp(x,y,roof+16,red,1)
    for j in range(3):
        box(x+rand(-.35,.35)*w,y+rand(-.35,.35)*d,roof+1,4,6,rand(2,5),steel)
    for z in range(10,int(roof)-1,4):
        for side in (1,-1):
            xface = x - (w/2+.1)*(1 if x>0 else -1)
            yface = y-d/2-.1
            if side==1:
                box(x,yface,z,w,.2,1.6,dark)
            else:
                box(xface,y,z,.2,d,1.6,dark)
            if rand(0,1)<.52: continue
            mat = pick(windows)
            for j in range(2,int(w if side==1 else d)-1,4):
                if rand(0,1)>.35: continue
                if side==1:
                    box(x-w/2+j,yface-.15,z,2.5,.2,1.4,mat)
                else:
                    box(xface+(.15 if x<0 else -.15),y-d/2+j,z,.2,2.5,1.4,mat)

for side in (-1,1):
    for y in range(-220,965,53):
        for x in range(166,605,52):
            if y<40 and x<240: continue
            if abs(y)<35: continue
            if y<0 and x>310: continue
            height = rand(14,64) if x<225 or y<100 else rand(24,154)
            tower(side*x,y,rand(24,46),rand(24,44),height)
    for y in range(80,900,15):
        lamp(side*142,y,10,white,.7)
for i in range(235):
    x,y = rand(-900,900),rand(940,1750)
    h = rand(26,125) * (1.35 if abs(x+155)>150 else .7)
    w = rand(18,56)
    box(x,y,0,w,w,h,steel)
    box(x,y,h,w*.65,w*.6,rand(3,15),dark)
    if i%3==0:
        box(x,y,h,2,2,28,dark)
        lamp(x,y,h+28,red,1.6)
# Reflected work lights hang just above the water, inside the lock.
for x in range(-120,121,30):
    bpy.ops.object.light_add(type='POINT',location=(x,-176,6))
    bulb = bpy.context.object.data
    bulb.energy = 2300
    bulb.color = (1,.27,.044)
    bulb.shadow_soft_size = 2
for x in (-104,104):
    for y in (-22,22):
        bpy.ops.object.light_add(type='POINT',location=(x,y,39))
        bulb = bpy.context.object.data
        bulb.energy = 8200
        bulb.color = (1,.30,.075)
        bulb.shadow_soft_size = 3
# Moorings, harbour cranes and freight waiting at the east quay.
for y in (66,124,242):
    x = 152
    box(x,y,8,15,16,4,steel)
    box(x,y,12,7,7,32,rust)
    box(x,y,44,12,9,4,dark)
    box(x-4,y,48,5,8,4,gold)
    for t in (-2,2):
        beam((x,y+t,46),(x-34,y+t,74),1,rust)
        beam((x+12,y+t,46),(x,y+t,60),.5,steel)
        beam((x,y+t,60),(x-34,y+t,74),.26,steel)
        beam((x-34,y+t,74),(x-34,y+t,20),.13,dark)
    lamp(x-34,y,74,red,.9)
    box(x-34,y,19,3,5,1,dark)
for x,y in ((-30,106),(82,282),(-58,438)):
    box(x,y,0,13,54,4,dark)
    box(x,y-15,4,12,8,7,concrete)
    box(x,y-15,11,14,8,2,steel)
    box(x,y-19,10,10,.25,1,white)
    for j in range(4):
        box(x,y-5+8*j,4,11,6,2,pick([steel,rust]))
        lamp(x+5,y-5+8*j,6,gold)
box(-220,1920,0,4500,1,420,steel)
mesh = bpy.data.meshes.new('Floodgate')
mesh.from_pydata(verts, [], faces)
for m in materials:
    mesh.materials.append(m)
mesh.polygons.foreach_set('material_index',slots)
scene.collection.objects.link(bpy.data.objects.new('Floodgate',mesh))
scene.use_nodes = True
nodes, link = scene.node_tree.nodes, scene.node_tree.links.new
glare = nodes.new('CompositorNodeGlare')
glare.glare_type = 'FOG_GLOW'
glare.quality = 'HIGH'
glare.threshold = .85
glare.size = 7 if int(width)<=1200 else 8
link(nodes['Render Layers'].outputs[0],glare.inputs[0])
link(glare.outputs[0],nodes['Composite'].inputs[0])
for location in [(-155,-150,24),(-50,0,36),(55,0,36),(155,-150,24),(0,-150,18),(0,0,33)]:
    u,v,_ = world_to_camera_view(scene,cam,Vector(location))
    print('Anchor',location,round(u*100,2),round(100-v*100,2))
bpy.ops.render.render(write_still=True)
