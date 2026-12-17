// Above this level the engine lets an unmet need weigh on N-0's mood.
const NEED_PRESSURE_THRESHOLD = 0.6;

const COLORS = {
	good: "#38f7bd",
	low: "#a78bfa",
	energy: "#7dd3fc",
	exhausted: "#f59e0b",
	boredom: "#c4b5fd",
	need: "#7dd3fc",
	needUrgent: "#f59e0b"
};

export interface Gauge {
	key: string;
	label: string;
	value: number;
	color: string;
}

export function moodGauge(label: string, value: number): Gauge {
	return { key: "mood", label, value, color: value >= 0 ? COLORS.good : COLORS.low };
}

export function energyGauge(label: string, value: number): Gauge {
	return { key: "energy", label, value, color: value >= 0 ? COLORS.energy : COLORS.exhausted };
}

export function boredomGauge(label: string, value: number): Gauge {
	return { key: "boredom", label, value, color: COLORS.boredom };
}

export function needGauge(key: string, label: string, value: number): Gauge {
	return { key, label, value, color: value > NEED_PRESSURE_THRESHOLD ? COLORS.needUrgent : COLORS.need };
}
