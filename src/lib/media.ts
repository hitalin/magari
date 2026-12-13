// R2 の画像（/i/{key}）の縮小版と大きさ。画面とサーバーの両方から使う純粋関数。

// 縮小版の幅。/i/{key}?w= で求められるのはこの 4 つだけ（好きな幅を受けると、変換と置き場が際限なく増える）。
// 128 は一覧の顔（36px を 3 倍の画面で出しても足りる）
export const VARIANT_WIDTHS = [128, 480, 960, 1600] as const;
export type VariantWidth = (typeof VARIANT_WIDTHS)[number];

export function parseVariantWidth(value: string | null): VariantWidth | null {
	const w = Number(value);
	return (VARIANT_WIDTHS as readonly number[]).includes(w)
		? (w as VariantWidth)
		: null;
}

// 縮小版（AVIF）の R2 のキー。初めて求められたときに作って、ここに置く
export function variantKey(key: string, width: VariantWidth): string {
	return `variants/${key}@${width}.avif`;
}

// JPEG に直した版の R2 のキー（WebP の画像を保存する人向け。初めて求められたときに作る）
export function jpegKey(key: string): string {
	return `variants/${key}.jpg`;
}

// 元の画像を消すときに、一緒に消すキー
export function variantKeys(key: string): string[] {
	return [...VARIANT_WIDTHS.map((w) => variantKey(key, w)), jpegKey(key)];
}

// 「名前を付けて画像を保存」で渡す画像。画面に出している AVIF は、開けないアプリや貼れない場所がまだ多い。
// 上げた元が JPEG か PNG ならそれを、WebP なら JPEG に直した版（/i/{key}?as=jpeg）を保存させる
export function saveSrc(src: string): string {
	return src.startsWith("/i/") && src.endsWith(".webp")
		? `${src}?as=jpeg`
		: src;
}

// <source type="image/avif"> の srcset。R2 の画像でなければ null（そのまま <img> で出す）
export function srcsetOf(src: string): string | null {
	// もう幅を決めてある画像（ハコの顔の代わりに出すヘッダーの ?w=480）には重ねない
	if (!src.startsWith("/i/") || src.includes("?")) return null;
	return VARIANT_WIDTHS.map((w) => `${src}?w=${w} ${w}w`).join(", ");
}

// 一覧の小さな顔に出す画像。X のアイコンは 400px の版で持っているので、200px の版を取る（R2 の画像は Picture が縮小版を選ぶ）
export function faceSrc(src: string): string {
	return src.replace(
		/^(https:\/\/pbs\.twimg\.com\/profile_images\/.+)_400x400(\.\w+)$/,
		"$1_200x200$2",
	);
}

type Size = { width: number; height: number };

// 上げるときに調べた大きさを、ファイル名に入れておく（k3m9-1200x1700.jpg）。
// <img> に width / height を書いて、読み込む前から場所を取っておくため。表を足さずに済む
export function sizedName(id: string, ext: string, size: Size | null): string {
	return size && size.width > 0 && size.height > 0
		? `${id}-${size.width}x${size.height}.${ext}`
		: `${id}.${ext}`;
}

export function sizeOf(src: string | null | undefined): Size | null {
	const m = src && /-(\d+)x(\d+)\.[a-z]+$/.exec(src);
	return m ? { width: Number(m[1]), height: Number(m[2]) } : null;
}
