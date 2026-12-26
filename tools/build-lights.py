"""Makes site/data/lights.webp, the city lights of Earth view's night side, from NASA's night image as shipped in the npm package three-globe
(example/img/earth-night.jpg, public domain). python3 tools/build-lights.py <earth-night.jpg>"""
import sys
from PIL import Image, ImageChops, ImageFilter
im = Image.open(sys.argv[1]).convert('RGB'); r = im.split()[0]
# land and ice are blue there, and lights are bright in red too: red minus its own surroundings keeps the lights
near = r.resize((512, 256), Image.BOX).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(2)).resize(im.size, Image.BICUBIC)
d = ImageChops.subtract(r, near).point(lambda v: max(0, min(255, int((v - 14) * 2.6)))); w, h = im.size; top, low = int(18 / 180 * h), int(146 / 180 * h)
out = Image.new('L', im.size, 0); out.paste(d.crop((0, top, w, low)), (0, top)); out.save('site/data/lights.webp', quality=72, method=6)
