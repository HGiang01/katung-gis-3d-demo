import type { ComponentProps } from "react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface IconButtonProps extends ComponentProps<typeof Button> {
  /** Shown as the tooltip; also names the button unless aria-label is set. */
  label: string
  tooltipSide?: ComponentProps<typeof TooltipContent>["side"]
}

export function IconButton({
  label,
  tooltipSide = "left",
  size = "icon",
  ...buttonProps
}: IconButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button aria-label={label} size={size} {...buttonProps} />}
      />
      <TooltipContent side={tooltipSide}>{label}</TooltipContent>
    </Tooltip>
  )
}
