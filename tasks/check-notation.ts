// Checks that nothing in the story is left in the wrong chord notation.
//
//   npm run dev -- --port 5187, then in another terminal:
//   npx vite-node tasks/check-notation.ts -- --port 5187
//       with ?notation=nashville: fails on any roman numeral left
//   npx vite-node tasks/check-notation.ts -- --port 5187 --roman
//       with the option off: fails on any Nashville number
//   --dump FILE  also writes everything it read, by step (to diff two runs)
//   --screens DIR  also saves a screenshot of every step
//   --size 390x844  the window (default 1440x900)
//
// It steps through every slide in a headless Chrome, then opens search, a
// song's chords and the methods, reading the page's text and labels and what's
// painted on the canvases. It drives Chrome directly (set CHROME_PATH if it's
// somewhere unusual), so it needs no browser library.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import copy from "../src/data/copy.js";

const args = process.argv.slice(2).filter((arg) => arg !== "--");
const valueOf = (name: string) =>
	args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const port = valueOf("--port") ?? "5173";
const expectRoman = args.includes("--roman");
const dumpFile = valueOf("--dump");
const screensDir = valueOf("--screens");
const [width, height] = (valueOf("--size") ?? "1440x900")
	.split("x")
	.map(Number);
const chromePath =
	process.env.CHROME_PATH ??
	"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// Long enough for the map to come to rest and the text to arrive.
const SLIDE_SETTLE_MS = 4500;
const STEP_SETTLE_MS = 1500;
const HOVER_SETTLE_MS = 300;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ------------------------------------------------------------ what's wrong

const NUMERAL =
	"[b#♭♯]?(?:VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)[°ø+]?\\d?";
const START = "(?<![\\p{L}\\p{N}'’.])";
const END = "(?![\\p{L}\\p{N}'’])";
const NUMERALS = new RegExp(`${START}${NUMERAL}${END}`, "gu");
const NUMERAL_RUN = new RegExp(
	`${START}${NUMERAL}(?:(?: → |[ \\-–])${NUMERAL})+${END}`,
	"u"
);
const NUMBER = "[♭♯]?[1-7](?:m|°)?";
const NUMBER_CHORD = new RegExp(`^${NUMBER}$`, "u");
const NUMBER_RUN = new RegExp(
	`(?<![\\p{L}\\p{N}])${NUMBER}(?:(?: → |[\\-–])${NUMBER}){2,}(?![\\p{L}\\p{N}])`,
	"u"
);

// Songs and artists with a numeral of their own ("Louis XIV" doesn't count,
// "Pt. II" does), which are never chords.
const snapshot = JSON.parse(
	fs.readFileSync(path.join(process.cwd(), "static/data/hexmap.json"), "utf8")
) as { titles: string[]; artists: string[][] };
const songNames = [...new Set([...snapshot.titles, ...snapshot.artists.flat()])]
	.filter((name) => name.length > 3 && name.match(NUMERALS))
	.sort((a, b) => b.length - a.length);

type Found = { kind: "text" | "chord" | "canvas" | "methods"; text: string };

const leftover = ({ kind, text }: Found): boolean => {
	if (expectRoman) {
		return kind === "chord" ? NUMBER_CHORD.test(text) : NUMBER_RUN.test(text);
	}
	const rest = songNames.reduce(
		(left, name) => left.replaceAll(name, ""),
		text
	);
	const numerals = rest.match(NUMERALS) ?? [];
	if (numerals.length === 0) return false;
	if (kind === "chord" || kind === "methods") return true;
	// Elsewhere "I" is also a word, unless it's all there is.
	return (
		NUMERAL_RUN.test(rest) ||
		numerals.some((numeral) => !/^i$/i.test(numeral)) ||
		/^i$/i.test(rest.trim())
	);
};

// ------------------------------------------------------------ in the page

// Notes everything painted as text on any canvas.
const RECORD_CANVAS_TEXT = `
	window.__painted = new Set();
	for (const context of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) {
		const fillText = context.prototype.fillText;
		context.prototype.fillText = function (text, ...rest) {
			window.__painted.add(String(text));
			return fillText.call(this, text, ...rest);
		};
	}`;

// The page's text (hidden text too) and labels, and the canvases' text since
// the last call. Leaves out what's always drawn as numbers.
const READ_PAGE = `(() => {
	const found = [];
	const add = (kind, text) => {
		text = (text ?? "").replace(/\\s+/g, " ").trim();
		if (text) found.push({ kind, text });
	};
	const kindOf = (el) =>
		el.closest("svg.chord") ? "chord" : el.closest(".methods") ? "methods" : "text";
	const skipped = (el) => el.closest("script, style, noscript, [data-notation]");
	const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) {
		const el = walker.currentNode.parentElement;
		if (el && !skipped(el)) add(kindOf(el), walker.currentNode.textContent);
	}
	for (const el of document.body.querySelectorAll("*")) {
		if (skipped(el)) continue;
		for (const name of ["aria-label", "title", "placeholder", "alt"])
			if (el.hasAttribute(name)) add(kindOf(el), el.getAttribute(name));
		if (el instanceof HTMLInputElement) add("text", el.value);
	}
	for (const text of window.__painted) add("canvas", text);
	window.__painted.clear();
	return found;
})()`;

// ------------------------------------------------------------ the browser

const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "check-notation-"));
const chrome = spawn(
	chromePath,
	[
		"--headless=new",
		"--remote-debugging-port=0",
		`--user-data-dir=${userDataDir}`,
		`--window-size=${width},${height}`,
		"--mute-audio",
		"--no-first-run",
		"about:blank"
	],
	{ stdio: ["ignore", "ignore", "pipe"] }
);

const connect = async () => {
	const url = await new Promise<string>((resolve, reject) => {
		let log = "";
		chrome.stderr.on("data", (chunk) => {
			log += chunk;
			const match = log.match(/DevTools listening on (ws:\S+)/);
			if (match) resolve(match[1]);
		});
		chrome.on("error", reject);
		chrome.on("exit", () => reject(new Error(`Chrome didn't start\n${log}`)));
	});
	const socket = new WebSocket(url);
	await new Promise((resolve, reject) => {
		socket.onopen = resolve;
		socket.onerror = reject;
	});
	let lastId = 0;
	const waiting = new Map<number, (message: any) => void>();
	socket.onmessage = ({ data }) => {
		const message = JSON.parse(String(data));
		waiting.get(message.id)?.(message);
		waiting.delete(message.id);
	};
	let sessionId: string | undefined;
	const send = (method: string, params: object = {}): Promise<any> =>
		new Promise((resolve, reject) => {
			const id = ++lastId;
			waiting.set(id, ({ result, error }) =>
				error
					? reject(new Error(`${method}: ${error.message}`))
					: resolve(result)
			);
			socket.send(JSON.stringify({ id, method, params, sessionId }));
		});
	// The tab it opened with: a tab made in the background draws too slowly for
	// the map's moves to finish.
	const { targetInfos } = await send("Target.getTargets");
	const { targetId } = targetInfos.find(
		({ type }: { type: string }) => type === "page"
	);
	({ sessionId } = await send("Target.attachToTarget", {
		targetId,
		flatten: true
	}));
	return send;
};

const failures: string[] = [];
const dump: Record<string, string[]> = {};
let chordCount = 0;

const run = async () => {
	const send = await connect();
	const evaluate = async (expression: string) => {
		const { result, exceptionDetails } = await send("Runtime.evaluate", {
			expression,
			returnByValue: true,
			awaitPromise: true
		});
		if (exceptionDetails)
			throw new Error(
				exceptionDetails.exception?.description ?? exceptionDetails.text
			);
		return result.value;
	};
	const press = async (key: string) => {
		for (const type of ["keyDown", "keyUp"])
			await send("Input.dispatchKeyEvent", { type, key, code: key });
	};
	const moveTo = (x: number, y: number) =>
		send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });

	const check = async (step: string, screenshot = true) => {
		// e.g. the dev server saw a file change: what follows would be another page
		if (!(await evaluate("window.__checking === true")))
			throw new Error(`${step}: the page reloaded, run this again`);
		const found: Found[] = await evaluate(READ_PAGE);
		chordCount += found.filter(({ kind }) => kind === "chord").length;
		const lines = found.map(({ kind, text }) => `${kind}: ${text}`);
		dump[step] = [...new Set([...(dump[step] ?? []), ...lines])].sort();
		const wrong = new Set(
			found
				.filter(leftover)
				.map(({ kind, text }) => `${step}: ${kind}: ${text}`)
		);
		failures.push(...[...wrong].filter((line) => !failures.includes(line)));
		const param = await evaluate(
			`new URL(location.href).searchParams.get("notation")`
		);
		if (param !== (expectRoman ? null : "nashville"))
			failures.push(`${step}: ?notation is ${param}`);
		if (screenshot && screensDir) {
			const { data } = await send("Page.captureScreenshot", { format: "png" });
			const file = `${step.replace(/\W+/g, "-")}.png`;
			fs.writeFileSync(path.join(screensDir, file), data, "base64");
		}
	};
	const search = async (text: string) => {
		await evaluate(`(() => {
			const input = document.querySelector(".search input");
			input.focus();
			input.select();
		})()`);
		await send("Input.insertText", { text });
		await sleep(STEP_SETTLE_MS);
	};
	// Hovers all over the map, for its tooltips and hover labels.
	const hoverMap = async (step: string) => {
		for (let y = 0.3; y < 0.95; y += 0.13) {
			for (let x = 0.15; x < 0.9; x += 0.09) {
				await moveTo(width * x, height * y);
				await sleep(HOVER_SETTLE_MS);
				await check(step, false);
			}
		}
		if (screensDir) await check(step);
		await moveTo(1, 1);
	};

	await send("Page.enable");
	await send("Emulation.setDeviceMetricsOverride", {
		width,
		height,
		deviceScaleFactor: 1,
		mobile: width < 500
	});
	await send("Page.addScriptToEvaluateOnNewDocument", {
		source: RECORD_CANVAS_TEXT
	});
	await send("Page.navigate", {
		url: `http://localhost:${port}/${expectRoman ? "" : "?notation=nashville"}`
	});
	await sleep(SLIDE_SETTLE_MS);
	await evaluate("window.__checking = true");

	const slides = copy.sections.flatMap((section) => section.slides);
	for (let i = 0; i < slides.length; i++) {
		if (i > 0) {
			await press("ArrowRight");
			await sleep(SLIDE_SETTLE_MS);
		}
		await check(`slide ${i}`);
		if (slides[i].stage?.component === "EffectiveProgressions") {
			await evaluate(
				`document.querySelectorAll("button[aria-expanded=false]").forEach((el) => el.click())`
			);
			await sleep(STEP_SETTLE_MS);
			await check(`slide ${i} chords shown`);
		}
	}

	if (!(await evaluate(`!!document.querySelector(".search input")`)))
		throw new Error("Didn't reach the explore slide");
	await hoverMap("explore hover");
	await search(expectRoman ? "I V vi IV" : "1 5 6m 4");
	if (!(await evaluate(`!!document.querySelector(".search .heading")`)))
		failures.push("search: the progression wasn't read");
	await check("search progression");
	await search("G D Em C");
	await check("search chord names");
	await search("vamp");
	await check("search cluster name");
	await press("Enter");
	await sleep(SLIDE_SETTLE_MS);
	await check("cluster picked");
	await hoverMap("cluster picked hover");
	await search("rolling stones");
	await press("Enter");
	await sleep(SLIDE_SETTLE_MS);
	await check("artist picked");
	await search("don't stop believin");
	await press("Enter");
	await sleep(SLIDE_SETTLE_MS);
	await check("song picked");
	const openedChords = await evaluate(`(() => {
		const button = document.querySelector(".full-chords");
		button?.click();
		return !!button;
	})()`);
	await sleep(SLIDE_SETTLE_MS);
	if (
		!openedChords ||
		!(await evaluate(`!!document.querySelector(".drawer .group")`))
	)
		failures.push("drawer: a song's chords didn't open");
	await check("drawer");
	await evaluate(`document.querySelector(".drawer .close")?.click()`);
	await sleep(STEP_SETTLE_MS);
	await evaluate(
		`document.querySelector("button[aria-label=Methods]")?.click()`
	);
	await sleep(STEP_SETTLE_MS);
	if (!(await evaluate(`!!document.querySelector(".methods")`)))
		failures.push("methods: didn't open");
	await check("methods");
};

if (screensDir) fs.mkdirSync(screensDir, { recursive: true });
try {
	await run();
	if (chordCount === 0) failures.push("no chords were found at all");
	if (dumpFile) fs.writeFileSync(dumpFile, JSON.stringify(dump, null, "\t"));
} finally {
	chrome.removeAllListeners("exit");
	const exited = new Promise((resolve) => chrome.on("exit", resolve));
	chrome.kill();
	await exited;
	fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5 });
}

if (failures.length) {
	console.error(`${failures.length} left behind:\n${failures.join("\n")}`);
	process.exit(1);
}
console.log(
	`Nothing left behind: ${Object.keys(dump).length} steps, ${chordCount} chord labels read.`
);
process.exit(0);
