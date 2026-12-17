import type { ReactNode } from "react";

// Steps through time one cycle at a time: earlier on the left, later on the right.
export function CycleNav({
	children,
	onEarlier,
	onLater,
	labels
}: {
	children: ReactNode;
	onEarlier: (() => void) | null; // null: nothing further in that direction
	onLater: (() => void) | null;
	labels: { earlier: string; later: string };
}) {
	return (
		<nav className="cycle-nav">
			<button onClick={() => onEarlier?.()} disabled={!onEarlier} aria-label={labels.earlier} title={labels.earlier}>
				‹
			</button>
			<span>{children}</span>
			<button onClick={() => onLater?.()} disabled={!onLater} aria-label={labels.later} title={labels.later}>
				›
			</button>
		</nav>
	);
}
