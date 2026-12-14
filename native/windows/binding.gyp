{
  "targets": [{
    "target_name": "windows",
    "sources": ["windows.cc"],
    "defines": ["NAPI_VERSION=8", "NOMINMAX", "WIN32_LEAN_AND_MEAN"],
    "libraries": ["windowsapp.lib"],
    "win_delay_load_hook": "true",
    "msvs_settings": {
      "VCCLCompilerTool": {
        "ExceptionHandling": 1,
        "RuntimeLibrary": 0,
        "AdditionalOptions": ["/std:c++20", "/permissive-", "/utf-8", "/Zc:__cplusplus"]
      }
    }
  }]
}
