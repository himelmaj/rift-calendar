import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "@clr/ui/lib/utils";
import type * as React from "react";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
	return (
		<InputPrimitive
			type={type}
			data-slot="input"
			className={cn(
				"border-border file:text-foreground placeholder:text-muted-foreground focus-visible:border-foreground/40 focus-visible:ring-ring/30 disabled:bg-muted/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 h-9 w-full min-w-0 rounded-none border bg-transparent px-3 py-1 text-sm transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-xs file:font-medium focus-visible:ring-1 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-1",
				className,
			)}
			{...props}
		/>
	);
}

export { Input };
