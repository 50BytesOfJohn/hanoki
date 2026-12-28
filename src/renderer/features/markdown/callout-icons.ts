import {
  Alert02Icon,
  AlertCircleIcon,
  ArrowRight01Icon,
  BulbIcon,
  CheckmarkCircle02Icon,
  HelpCircleIcon,
  InformationCircleIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hanoki/ui/components/icon";

import { getCalloutKind } from "./callout";

export const TOGGLE_ICON: IconSvgElement = ArrowRight01Icon;

const ICONS: Record<string, IconSvgElement> = {
  note: InformationCircleIcon,
  idea: BulbIcon,
  question: HelpCircleIcon,
  success: CheckmarkCircle02Icon,
  warning: Alert02Icon,
  danger: AlertCircleIcon,
};

export function getCalloutIcon(kind: string): IconSvgElement {
  return ICONS[getCalloutKind(kind).look]!;
}
