import { requireOptionalNativeModule } from "expo";

type GxPip = {
  enter(): Promise<boolean>;
  addListener(event: "onToggle", listener: () => void): { remove(): void };
};

/** Android only; null on other platforms. */
export const gxPip = requireOptionalNativeModule<GxPip>("GxPip");
