"""Rasterize small inventory previews from the local Minecraft client assets."""

import math
import struct
import zlib


PNG_HEADER = b"\x89PNG\r\n\x1a\n"
ICON_SIZE = 32
FACE_NAMES = ("down", "up", "north", "south", "west", "east")


def decode_png(data):
    """Read the small, non-interlaced PNGs used for vanilla textures."""
    if len(data) < 33 or not data.startswith(PNG_HEADER):
        return None
    width, height, bits, color, compression, filtering, interlace = struct.unpack_from(">IIBBBBB", data, 16)
    channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}.get(color)
    if (not channels or not 1 <= width <= 256 or not 1 <= height <= 256 or
            compression or filtering or interlace or
            bits not in ((1, 2, 4, 8) if channels == 1 else (8,))):
        return None
    offset, blocks, palette, transparency = 8, [], b"", b""
    while offset + 12 <= len(data):
        length, kind = struct.unpack_from(">I4s", data, offset)
        payload = data[offset + 8:offset + 8 + length]
        if kind == b"PLTE":
            palette = payload
        elif kind == b"tRNS":
            transparency = payload
        elif kind == b"IDAT":
            blocks.append(payload)
        elif kind == b"IEND":
            break
        offset += length + 12

    stride = (width * channels * bits + 7) // 8
    step = (channels * bits + 7) // 8
    limit = (stride + 1) * height
    decoder = zlib.decompressobj()
    raw = decoder.decompress(b"".join(blocks), limit + 1)
    if not decoder.eof or len(raw) != limit:
        return None
    previous, pixels = bytearray(stride), []
    mask = (1 << bits) - 1
    for offset in range(0, len(raw), stride + 1):
        mode = raw[offset]
        if mode > 4:
            return None
        row = bytearray(raw[offset + 1:offset + 1 + stride])
        for i, sample in enumerate(row):
            left = row[i - step] if i >= step else 0
            above = previous[i]
            upper_left = previous[i - step] if i >= step else 0
            if mode == 4:
                estimate = left + above - upper_left
                predictor = min((left, above, upper_left), key=lambda value: abs(estimate - value))
            else:
                predictor = (0, left, above, (left + above) // 2)[mode]
            row[i] = (sample + predictor) & 255
        previous = row
        for x in range(width):
            if color in (0, 3):
                bit = x * bits
                value = (row[bit // 8] >> (8 - bits - bit % 8)) & mask
                if color == 3:
                    rgb = palette[value * 3:value * 3 + 3]
                    if len(rgb) != 3:
                        return None
                    pixels.append((*rgb, transparency[value] if value < len(transparency) else 255))
                else:
                    shade = value * 255 // mask
                    pixels.append((shade, shade, shade, 0 if transparency == bytes((0, value)) else 255))
            else:
                sample = row[x * channels:(x + 1) * channels]
                if color == 4:
                    pixels.append((sample[0], sample[0], sample[0], sample[1]))
                elif color == 2:
                    key = bytes(component for channel in sample for component in (0, channel))
                    pixels.append((*sample, 0 if transparency == key else 255))
                else:
                    pixels.append(tuple(sample))
    return width, height, pixels


def encode_png(width, height, pixels):
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    # Indexed thumbnails are smaller, especially when they share a few shaded colours.
    palette = dict.fromkeys(pixels)
    if len(palette) <= 256:
        indices = {pixel: index for index, pixel in enumerate(palette)}
        samples = bytes(indices[pixel] for pixel in pixels)
        extra = chunk(b"PLTE", bytes(channel for pixel in palette for channel in pixel[:3]))
        extra += chunk(b"tRNS", bytes(pixel[3] for pixel in palette))
        color, stride = 3, width
    else:
        samples = bytes(channel for pixel in pixels for channel in pixel)
        extra = b""
        color, stride = 6, width * 4
    rows = b"".join(b"\x00" + samples[start:start + stride] for start in range(0, len(samples), stride))
    return (PNG_HEADER + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, color, 0, 0, 0)) +
            extra + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def spin(point, axis, angle, origin=(0, 0, 0), rescale=False):
    if not angle:
        return point
    a, b = {"x": (1, 2), "y": (2, 0), "z": (0, 1)}[axis]
    cosine, sine = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    ratio = 1 / max(abs(cosine), abs(sine)) if rescale else 1
    p, q = point[a] - origin[a], point[b] - origin[b]
    rotated = list(point)
    rotated[a] = (cosine * p - sine * q) * ratio + origin[a]
    rotated[b] = (sine * p + cosine * q) * ratio + origin[b]
    return tuple(rotated)


def box_faces(start, end):
    x0, y0, z0 = start
    x1, y1, z1 = end
    # Each face starts at its upper-left texture corner, followed by its
    # upper-right and lower-left corners.
    return {
        "down": ((x0, y0, z1), (x1, y0, z1), (x0, y0, z0), (x0, 16-z1, x1, 16-z0), .54),
        "up": ((x0, y1, z0), (x1, y1, z0), (x0, y1, z1), (x0, z0, x1, z1), 1),
        "north": ((x1, y1, z0), (x0, y1, z0), (x1, y0, z0), (16-x1, 16-y1, 16-x0, 16-y0), .73),
        "south": ((x0, y1, z1), (x1, y1, z1), (x0, y0, z1), (x0, 16-y1, x1, 16-y0), .73),
        "west": ((x0, y1, z0), (x0, y1, z1), (x0, y0, z0), (z0, 16-y1, z1, 16-y0), .87),
        "east": ((x1, y1, z1), (x1, y1, z0), (x1, y0, z1), (16-z1, 16-y1, 16-z0, 16-y0), .87),
    }


def preview_box(start, end, texture, uv=None):
    faces = {name: {"texture": texture} for name in FACE_NAMES}
    for face, rectangle in (uv or {}).items():
        faces[face]["uv"] = rectangle
    return {"from": start, "to": end, "faces": faces}


def atlas_box(start, end, texture, origin, size, atlas):
    """Unfold a skin's box texture into the six face coordinates."""
    u, v = origin
    width, height, depth = size
    aw, ah = atlas[:2]
    top = v + depth
    corners = {
        "down": (u + depth + width, v, u + depth + 2*width, top),
        "up": (u + depth, v, u + depth + width, top),
        "west": (u, top, u + depth, top + height),
        "north": (u + depth, top, u + depth + width, top + height),
        "east": (u + depth + width, top, u + 2*depth + width, top + height),
        "south": (u + 2*depth + width, top, u + 2*depth + 2*width, top + height),
    }
    return preview_box(start, end, texture, {
        face: (left*16/aw, upper*16/ah, right*16/aw, lower*16/ah)
        for face, (left, upper, right, lower) in corners.items()
    })


def render_boxes(models, get_texture, resolve_texture):
    """Draw textured cuboid faces with a depth buffer and the model's GUI angle."""
    faces, bounds = [], []
    gui = models[0][0]["gui"]
    rotation = gui.get("rotation", [30, 225, 0])

    for model, offset in models:
        for element in model["elements"]:
            local = element.get("rotation", {})

            def project(point):
                if local:
                    point = spin(point, local["axis"], local["angle"], local["origin"], local.get("rescale", False))
                point = tuple(value + shift for value, shift in zip(point, offset))
                for axis, angle in reversed(list(zip("xyz", rotation))):
                    point = spin(point, axis, angle)
                return point[0], -point[1], point[2]

            box = box_faces(element["from"], element["to"])
            for name, face in element["faces"].items():
                start, right, bottom, uv, shade = box[name]
                texture = get_texture(resolve_texture(model["textures"], face["texture"]))
                if texture is None:
                    continue
                a, b, c = map(project, (start, right, bottom))
                u, v = tuple(k-j for j,k in zip(a,b)), tuple(k-j for j,k in zip(a,c))
                if u[0]*v[1] - u[1]*v[0] <= 0.00001:
                    continue
                # The fourth point is opposite the face's origin.
                bounds.extend((a, b, c, tuple(k+l-j for j,k,l in zip(a,b,c))))
                faces.append((a, u, v, texture, face.get("uv", uv), face.get("rotation", 0), shade))
    if not faces:
        return None
    left, top = (min(point[axis] for point in bounds) for axis in (0, 1))
    right, bottom = (max(point[axis] for point in bounds) for axis in (0, 1))
    zoom = min(2.4, (ICON_SIZE - 4) / max(right-left, bottom-top))
    cx, cy = (right+left) / 2, (bottom+top) / 2
    pixels = [(0, 0, 0, 0)] * (ICON_SIZE ** 2)
    depth = [-math.inf] * len(pixels)
    for a, u, v, texture, uv, turns, shade in faces:
        width, height, samples = texture
        determinant = u[0]*v[1] - u[1]*v[0]
        for y in range(ICON_SIZE):
            dy = (y + .5 - ICON_SIZE/2) / zoom + cy - a[1]
            for x in range(ICON_SIZE):
                dx = (x + .5 - ICON_SIZE/2) / zoom + cx - a[0]
                s, t = (dx*v[1] - dy*v[0]) / determinant, (dy*u[0] - dx*u[1]) / determinant
                if not (0 <= s < 1 and 0 <= t < 1):
                    continue
                index = y * ICON_SIZE + x
                distance = a[2] + s*u[2] + t*v[2]
                if distance <= depth[index]:
                    continue
                for _ in range((turns // 90) % 4):
                    s, t = t, 1-s
                tx = min(width-1, max(0, int((uv[0] + s*(uv[2]-uv[0])) * width / 16)))
                ty = min(height-1, max(0, int((uv[1] + t*(uv[3]-uv[1])) * height / 16)))
                red, green, blue, alpha = samples[ty*width+tx]
                if alpha:
                    pixels[index] = (round(red*shade), round(green*shade), round(blue*shade), alpha)
                    depth[index] = distance
    if not any(pixel[3] for pixel in pixels):
        return None
    return encode_png(ICON_SIZE, ICON_SIZE, pixels)


def render_layers(layers):
    """Combine the sprite layers and their default item tints."""
    if not layers:
        return None
    size = layers[0][0][0]
    pixels = [(0, 0, 0, 0)] * (size * size)
    for (width, height, samples), tint in layers:
        for y in range(size):
            ty = y*width//size
            if ty >= height:
                continue
            for x in range(size):
                index = y * size + x
                r, g, b, opacity = samples[ty*width + x*width//size]
                if not opacity:
                    continue
                red, green, blue, alpha = pixels[index]
                top, bottom = opacity / 255, alpha * (1 - opacity / 255) / 255
                total = top + bottom
                shaded = ((r * tint[0] / 255, g * tint[1] / 255, b * tint[2] / 255))
                channels = [round((a*top + d*bottom) / total) for a, d in zip(shaded, (red, green, blue))]
                pixels[index] = (*channels, round(total * 255))
    return encode_png(size, size, pixels)
