const encoder = new TextEncoder();

/** Compares secrets without leaking their length or where they differ through timing. */
export async function safeEqual(a: string, b: string): Promise<boolean> {
	const [x, y] = await Promise.all([
		crypto.subtle.digest('SHA-256', encoder.encode(a)),
		crypto.subtle.digest('SHA-256', encoder.encode(b))
	]);
	const xb = new Uint8Array(x);
	const yb = new Uint8Array(y);
	let diff = 0;
	for (let i = 0; i < xb.length; i++) diff |= xb[i] ^ yb[i];
	return diff === 0;
}
