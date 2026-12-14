// Typdeklaration für das gebündelte WASM-ESM-Modul von libheif-js.
declare module 'libheif-js/libheif-wasm/libheif-bundle.mjs' {
  export interface LibheifError {
    code: { value: number };
    message?: string;
  }
  export interface LibheifDecodedChannel {
    id: { value: number };
    width: number;
    height: number;
    stride: number;
    data: Uint8Array;
  }
  export interface LibheifDecoded {
    code?: unknown;
    image: unknown;
    channels: LibheifDecodedChannel[];
  }
  export interface LibheifModule {
    heif_error_code: { heif_error_Ok: { value: number } };
    heif_colorspace: { heif_colorspace_RGB: unknown };
    heif_chroma: { heif_chroma_interleaved_RGBA: unknown };
    heif_channel: { heif_channel_interleaved: { value: number } };
    heif_context_alloc(): unknown;
    heif_context_free(ctx: unknown): void;
    heif_context_read_from_memory(ctx: unknown, data: Uint8Array): LibheifError;
    heif_js_context_get_primary_image_handle(ctx: unknown): unknown;
    heif_js_context_get_list_of_top_level_image_IDs(ctx: unknown): number[] | { code: unknown };
    heif_js_context_get_image_handle(ctx: unknown, id: number): unknown;
    heif_image_handle_get_width(handle: unknown): number;
    heif_image_handle_get_height(handle: unknown): number;
    heif_image_handle_release(handle: unknown): void;
    heif_js_decode_image2(
      handle: unknown,
      colorspace: unknown,
      chroma: unknown,
    ): Promise<LibheifDecoded> | LibheifDecoded;
    heif_image_release(image: unknown): void;
  }
  const factory: (options?: unknown) => LibheifModule;
  export default factory;
}
