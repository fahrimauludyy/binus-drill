import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#22262E] bg-[#181B20] text-[#F3F4F6]",
        emerald: "border-[#10B981]/30 bg-[#10B981]/12 text-[#34D399]",
        warning: "border-[#F59E0B]/30 bg-[#F59E0B]/12 text-[#FBBF24]",
        destructive: "border-[#EF4444]/30 bg-[#EF4444]/12 text-[#F87171]",
        muted: "border-[#22262E] bg-[#111317] text-[#9CA3AF]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
