import { requireOptionalNativeModule } from "expo";

type GxPip = {
  enter(): Promise<boolean>;
  setAuto(on: boolean): Promise<void>;
  addListener(event: "onToggle", listener: () => void): { remove(): void };
  addListener(event: "onMode", listener: (e: { active: boolean; closed: boolean }) => void): { remove(): void };
};

/** Android only; null on other platforms. */
export const gxPip = requireOptionalNativeModule<GxPip>("GxPip");
