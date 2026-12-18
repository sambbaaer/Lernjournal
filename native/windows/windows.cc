// Kleine, synchrone Node-API-Grenze. Das Add-on läuft auf dem Hauptthread
// von Electron. Es öffnet weder Dateien noch Netzwerkverbindungen.
#include <windows.h>
#include <appmodel.h>
#include <node_api.h>
#include <winrt/Windows.ApplicationModel.h>
#include <winrt/Windows.Data.Xml.Dom.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <winrt/Windows.UI.Notifications.h>
#include <winrt/Windows.UI.Shell.h>
#include <cmath>
#include <iterator>
#include <string>
#include "laf.generated.h"

namespace {
using namespace winrt;
using namespace winrt::Windows::ApplicationModel;
using namespace winrt::Windows::UI::Notifications;
using namespace winrt::Windows::UI::Shell;
using winrt::Windows::Data::Xml::Dom::XmlDocument;

bool packaged() {
  UINT32 length = 0;
  return GetCurrentPackageFullName(&length, nullptr) == ERROR_INSUFFICIENT_BUFFER;
}

// Die Referenz ist die einzige Berechtigung zum Beenden. DeactivateFocus()
// würde auch fremde Fokussitzungen beenden und wird deshalb nie aufgerufen.
FocusSession owned{nullptr};
bool unlock() {
  if (!packaged() || !credentials[0][0]) return false;
  const auto status = LimitedAccessFeatures::TryUnlockFeature(
    credentials[0], credentials[1], credentials[2]).Status();
  return (status == LimitedAccessFeatureStatus::Available ||
          status == LimitedAccessFeatureStatus::AvailableWithoutToken) &&
         FocusSessionManager::IsSupported();
}

bool supported() {
  static const bool available = [] {
    try { return unlock(); } catch (...) { return false; }
  }();
  return available;
}

winrt::Windows::Foundation::DateTime deadline(napi_env env, napi_value value) {
  double ms = 0;
  if (napi_get_value_double(env, value, &ms) != napi_ok || !std::isfinite(ms) ||
      ms < 0 || ms > 32503680000000.0) throw hresult_invalid_argument();
  // WinRT zählt 100-ns-Schritte seit 1601, JavaScript ms seit 1970.
  return winrt::Windows::Foundation::DateTime{
    winrt::clock::duration{(static_cast<int64_t>(ms) + 11644473600000LL) * 10000LL}};
}

bool schedule(napi_env env, napi_value* args) {
  size_t length = 0;
  if (napi_get_value_string_utf16(env, args[0], nullptr, 0, &length) != napi_ok ||
      !length || length > 8192) return false;
  std::u16string xml(length, u' ');
  if (napi_get_value_string_utf16(env, args[0], xml.data(), length + 1, &length) != napi_ok)
    return false;
  XmlDocument document;
  document.LoadXml(hstring(reinterpret_cast<const wchar_t*>(xml.data()), static_cast<uint32_t>(length)));
  ScheduledToastNotification toast(document, deadline(env, args[1]));
  toast.Id(L"journal");
  ToastNotificationManager::CreateToastNotifier().AddToSchedule(toast);
  return true;
}

// Ein Lesefehler ist kein Ausschalten des Fokus. Nur ein ausdrückliches
// false darf die Schreibzeit unterbrechen. Die Sitzungs-ID bleibt hier.
napi_value focusActive(napi_env env, napi_callback_info) noexcept {
  napi_value value{};
  try {
    if (supported()) {
      const auto manager = FocusSessionManager::GetDefault();
      if (manager) {
        napi_get_boolean(env, manager.IsFocusActive(), &value);
        return value;
      }
    }
  } catch (...) {}
  napi_get_null(env, &value);
  return value;
}

enum class Op { identity, schedule, remove, available, start, end };
template<Op op> napi_value invoke(napi_env env, napi_callback_info info) noexcept {
  bool ok = false;
  try {
    size_t count = 2;
    napi_value args[2]{};
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) == napi_ok && packaged()) {
      switch (op) {
        case Op::identity: ok = true; break;
        case Op::available: ok = supported(); break;
        case Op::schedule: ok = count == 2 && schedule(env, args); break;
        case Op::remove: {
          const auto notifier = ToastNotificationManager::CreateToastNotifier();
          for (auto const& item : notifier.GetScheduledToastNotifications()) {
            if (item.Id() == L"journal") notifier.RemoveFromSchedule(item);
          }
          ok = true;
          break;
        }
        case Op::start: {
          if (!supported() || owned || count != 1) break;
          const auto manager = FocusSessionManager::GetDefault();
          if (!manager || manager.IsFocusActive()) break;
          owned = manager.TryStartFocusSession(deadline(env, args[0]));
          ok = static_cast<bool>(owned);
          break;
        }
        case Op::end:
          if (owned) {
            auto current = owned;
            owned = nullptr;
            current.End();
            ok = true;
          }
          break;
      }
    }
  } catch (...) {
    // Ältere Windows-Versionen, gesperrte Benachrichtigungen und abgelehnte
    // Freigaben dürfen das Schreiben und Speichern nie blockieren.
    ok = false;
  }
  napi_value value{};
  napi_get_boolean(env, ok, &value);
  return value;
}

napi_value init(napi_env env, napi_value exports) {
  const napi_property_descriptor properties[] = {
    {"isPackaged", nullptr, invoke<Op::identity>},
    {"scheduleToast", nullptr, invoke<Op::schedule>},
    {"removeScheduledToasts", nullptr, invoke<Op::remove>},
    {"focusAvailable", nullptr, invoke<Op::available>},
    {"focusActive", nullptr, focusActive},
    {"tryStartFocus", nullptr, invoke<Op::start>},
    {"endFocus", nullptr, invoke<Op::end>}
  };
  if (napi_define_properties(env, exports, std::size(properties), properties) != napi_ok)
    return nullptr;
  return exports;
}
}
NAPI_MODULE(NODE_GYP_MODULE_NAME, init)
