/**
 * Un ZIP sans compression : les images le sont déjà, et les positions sont petites.
 */
const TABLE = Uint32Array.from({length: 256}, (_, index) => {
	let value = index;
	for (let bit = 0; bit < 8; bit++) {
		value = value & 1 ? 0xEDB88320 ^ (value >>> 1) : value >>> 1;
	}
	return value;
});

function crc32(bytes) {
	let crc = 0xFFFFFFFF;
	for (const byte of bytes) {
		crc = TABLE[(crc ^ byte) & 0xFF] ^ (crc >>> 8);
	}
	return (crc ^ 0xFFFFFFFF) >>> 0;
}

const UTF8_NAMES = 0x0800;
const VERSION = 20;

/** Une date au format du ZIP : [heure, jour]. */
function dosDate(date) {
	return [
		date.getHours() << 11 | date.getMinutes() << 5 | date.getSeconds() >> 1,
		(date.getFullYear() - 1980) << 9 | (date.getMonth() + 1) << 5 | date.getDate()
	];
}

/** Écrit des nombres à la suite : [taille en octets, valeur]. */
function header(...fields) {
	const view = new DataView(new ArrayBuffer(fields.reduce((sum, [size]) => sum + size, 0)));
	let offset = 0;
	fields.forEach(([size, value]) => {
		view[size === 2 ? "setUint16" : "setUint32"](offset, value, true);
		offset += size;
	});
	return view.buffer;
}

/** files : [{ name, blob }]. */
export async function createZip(files) {
	const [time, day] = dosDate(new Date());
	const parts = [];
	const directory = [];
	let offset = 0;
	let directorySize = 0;
	for (const {name, blob} of files) {
		const path = new TextEncoder().encode(name);
		const crc = crc32(new Uint8Array(await blob.arrayBuffer()));
		const common = [[2, VERSION], [2, UTF8_NAMES], [2, 0], [2, time], [2, day], [4, crc], [4, blob.size], [4, blob.size], [2, path.length], [2, 0]];
		parts.push(header([4, 0x04034B50], ...common), path, blob);
		directory.push(header([4, 0x02014B50], [2, VERSION], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]), path);
		offset += 30 + path.length + blob.size;
		directorySize += 46 + path.length;
	}
	const end = header([4, 0x06054B50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, directorySize], [4, offset], [2, 0]);
	return new Blob([...parts, ...directory, end], {type: "application/zip"});
}
