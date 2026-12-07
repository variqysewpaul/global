// Fetches a sculpted piece for the wall: the two small pictures tools/bake-relief.py makes of it in public/relief (its
// shading, and its form), handed to the wall as one relief (src/board/gl.js, addRelief). A piece is fetched once, however
// many parts of the page ask for it: the three pieces at the head of the page come back in the house, as the devices of
// three of its parts.
const asked = new Map();

async function picture(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const blob = await res.blob();
  try {
    return await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  } catch {
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    await img.decode();
    return img;
  }
}

// gfx: the wall; name: the piece (public/relief/<name>.webp and <name>-form.png). Hands back a promise of the wall's handle.
export function loadRelief(gfx, name) {
  if (!asked.has(name)) {
    const coming = Promise.all([picture(`/relief/${name}.webp`), picture(`/relief/${name}-form.png`)]).then(([shade, form]) => {
      const handle = gfx.addRelief(shade, form);
      shade.close?.();
      form.close?.();
      return handle;
    });
    // (one that failed may be asked for again)
    coming.catch(() => asked.delete(name));
    asked.set(name, coming);
  }
  return asked.get(name);
}
