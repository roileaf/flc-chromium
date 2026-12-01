// Chromium switches. FLC's WebView2 flags plus what keeps a Foundry table smooth: a Foundry window
// behind another window, minimized, on a second monitor or unfocused keeps full frame rate and timers.
export const SWITCHES = [
	["force_high_performance_gpu"],
	["allow-running-insecure-content"],
	// Windows tells Chromium a covered window is hidden, and Chromium then stops drawing it.
	["disable-features", "CalculateNativeWinOcclusion"],
	["disable-renderer-backgrounding"],
	["disable-background-timer-throttling"],
	["disable-backgrounding-occluded-windows"]
	// No --use-angle / SkiaGraphite: benchmarked on a 114-light Kingmaker map (RTX 5070 Ti, 165 Hz),
	// ANGLE's default Direct3D 11 was best. D3D11on12: GPU 27% vs 16%, CPU +40%, slower frames;
	// Vulkan: ~87 fps vs ~160; Graphite: same as default.
	// No --max-old-space-size: a page's memory is capped at 4 GB by Chromium's pointer compression,
	// and that is already the default (checked: jsHeapSizeLimit stays 4192 MB with 8192 asked).
];

export function applySwitches(commandLine, switches = SWITCHES) {
	for (const [name, value] of switches) {
		if (value === undefined) commandLine.appendSwitch(name);
		else commandLine.appendSwitch(name, value);
	}
}
