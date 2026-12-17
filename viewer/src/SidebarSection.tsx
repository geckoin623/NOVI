import type { ReactNode } from "react";

export function SidebarSection({
	title,
	count,
	open,
	onToggle,
	children
}: {
	title: string;
	count?: number;
	open: boolean;
	onToggle: () => void;
	children: ReactNode;
}) {
	return (
		<section className={open ? "sidebar-section sidebar-section-open" : "sidebar-section"}>
			<h2>
				<button onClick={onToggle} aria-expanded={open}>
					<span className="sidebar-chevron" aria-hidden="true">
						›
					</span>
					{title}
					{count !== undefined && <span className="sidebar-count">{count}</span>}
				</button>
			</h2>
			{/* Hidden rather than removed, so opened life stories are still open when coming back. */}
			<div className="sidebar-body" hidden={!open}>
				{children}
			</div>
		</section>
	);
}
