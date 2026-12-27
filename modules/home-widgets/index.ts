import { requireOptionalNativeModule } from "expo";

type HomeWidgets = { connect(token: string, api: string, language: string, shop: string): Promise<void>; disconnect(): Promise<void>; refresh(): Promise<void>; openGallery(): Promise<void> };
/** Null where there are no home-screen widgets (iPhone, web, an older build). */
export const homeWidgets = requireOptionalNativeModule<HomeWidgets>("HomeWidgets");
