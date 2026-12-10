import { useEffect, useMemo, useRef } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { env } from "@/config/env";
import { useColorSchemeName } from "@/theme";
import {
  isAllowedTurnstileNavigation,
  isAllowedTurnstilePage,
  isTrustedTurnstileMessage,
  parseTurnstileMessage,
  turnstileOriginWhitelist,
  turnstilePageUrl,
} from "../model/turnstile";
import {
  TURNSTILE_HEIGHT,
  TURNSTILE_LABEL,
  type TurnstileFieldProps,
} from "./TurnstileField.types";

export function TurnstileField({
  siteKey,
  resetSignal,
  onToken,
  onError,
}: TurnstileFieldProps) {
  const scheme = useColorSchemeName();
  const callbacks = useRef({ onToken, onError });
  callbacks.current = { onToken, onError };

  const uri = useMemo(
    () => turnstilePageUrl(env.turnstilePageUrl, env.webUrl, siteKey, scheme),
    [siteKey, scheme],
  );
  const origin = useMemo(() => new URL(uri).origin, [uri]);
  const pageAllowed = isAllowedTurnstilePage(uri, env.appEnv);

  useEffect(() => {
    if (!pageAllowed) callbacks.current.onError();
  }, [pageAllowed]);

  const onMessage = (event: WebViewMessageEvent) => {
    if (!isTrustedTurnstileMessage(event.nativeEvent.url, origin)) return;
    const message = parseTurnstileMessage(event.nativeEvent.data);
    if (!message) return;
    if (message.type === "success") {
      callbacks.current.onToken(message.token);
      return;
    }
    callbacks.current.onToken(null);
    if (message.type === "error") callbacks.current.onError();
  };

  if (!pageAllowed) return null;

  return (
    <View
      testID="turnstile"
      accessibilityLabel={TURNSTILE_LABEL}
      className="overflow-hidden rounded-md"
      style={{ height: TURNSTILE_HEIGHT }}
    >
      <WebView
        key={`${resetSignal}:${uri}`}
        source={{ uri }}
        originWhitelist={turnstileOriginWhitelist(env.appEnv)}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        scrollEnabled={false}
        onMessage={onMessage}
        onError={() => callbacks.current.onError()}
        onHttpError={() => callbacks.current.onError()}
        onShouldStartLoadWithRequest={(request) =>
          isAllowedTurnstileNavigation(request.url, origin, env.appEnv)
        }
        style={{ backgroundColor: "transparent" }}
      />
    </View>
  );
}
