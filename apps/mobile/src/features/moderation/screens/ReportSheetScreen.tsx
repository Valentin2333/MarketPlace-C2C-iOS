import {
  queryKeys,
  type ThreadMessage,
  useListing,
  usePublicUser,
} from "@marketplace/api-client/query";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { View } from "react-native";
import { describeApiError, useFeatureFlags } from "@/data";
import { useRequireAuth, useSession } from "@/features/session";
import { haptics } from "@/platform/haptics";
import {
  Banner,
  Button,
  EmptyState,
  Icon,
  SheetScreen,
  showToast,
  Text,
} from "@/ui";
import { ReasonList } from "../components/ReasonList";
import { useBlockUser } from "../hooks/useBlocks";
import { useIsOnline } from "../hooks/useIsOnline";
import { useSubmitReport } from "../hooks/useSubmitReport";
import { moderationCopy } from "../model/copy";
import { reasonOptionsFor } from "../model/reasons";
import type { ReportKind } from "../model/routes";

const copy = moderationCopy.report;

export type ReportSheetScreenProps = {
  kind: ReportKind;
  id: string | null;
  listingId?: string | null;
  otherId?: string | null;
  onDismiss: () => void;
};

export function ReportSheetScreen(props: ReportSheetScreenProps) {
  const { kind, id, onDismiss } = props;
  const { messageReports } = useFeatureFlags();
  const { user } = useSession();

  if (kind === "message" && !messageReports) {
    return (
      <SheetScreen title={copy.titles.message} onDismiss={onDismiss}>
        <EmptyState
          icon="report"
          title={copy.unavailable}
          action={{ label: copy.done, onPress: onDismiss, variant: "tinted" }}
        />
      </SheetScreen>
    );
  }

  if (id === null || (kind === "user" && id === user?.id)) {
    return <InvalidTarget kind={kind} onDismiss={onDismiss} />;
  }

  return <ReportForm {...props} id={id} />;
}

function InvalidTarget({
  kind,
  onDismiss,
}: {
  kind: ReportKind;
  onDismiss: () => void;
}) {
  return (
    <SheetScreen title={copy.titles[kind]} onDismiss={onDismiss}>
      <EmptyState
        icon="warning"
        title={copy.invalid}
        action={{ label: copy.done, onPress: onDismiss, variant: "tinted" }}
      />
    </SheetScreen>
  );
}

type ReportFormProps = ReportSheetScreenProps & { id: string };

function useTargetContext(props: ReportFormProps) {
  const { kind, id, listingId, otherId } = props;
  const client = useQueryClient();
  const { user } = useSession();
  const listing = useListing(kind === "listing" ? id : "");
  const personId = kind === "user" ? id : kind === "message" ? otherId : null;
  const person = usePublicUser(personId ?? "");
  const thread =
    kind === "message" && listingId && otherId
      ? client.getQueryData<ThreadMessage[]>(
          queryKeys.messages.thread(listingId, otherId),
        )
      : undefined;
  const quoted = thread?.find((message) => message.id === id);
  const quote = quoted?.body ?? null;
  const subject =
    kind === "listing"
      ? (listing.data?.title ?? null)
      : (person.data?.name ?? null);
  const seller = kind === "listing" ? (listing.data?.seller ?? null) : null;
  const target = seller
    ? { id: seller.id, name: seller.name }
    : personId && kind !== "listing"
      ? { id: personId, name: person.data?.name ?? null }
      : null;
  const blockTarget = target && target.id !== user?.id ? target : null;
  const ownTarget = user
    ? seller?.id === user.id || quoted?.sender_id === user.id
    : false;
  return { subject, quote, blockTarget, ownTarget };
}

function ReportForm(props: ReportFormProps) {
  const { kind, id, onDismiss } = props;
  const [reason, setReason] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const online = useIsOnline();
  const requireAuth = useRequireAuth();
  const { submit, pending } = useSubmitReport(kind, id);
  const { subject, quote, blockTarget, ownTarget } = useTargetContext(props);
  const inFlight = useRef(false);
  const done = useRef(false);

  const onSubmit = async () => {
    if (reason === null || pending || inFlight.current || done.current) return;
    inFlight.current = true;
    try {
      await send(reason);
    } finally {
      inFlight.current = false;
    }
  };

  const send = async (chosen: string) => {
    if (!(await requireAuth())) return;
    if (!online) {
      showToast({ message: moderationCopy.offline.action, tone: "danger" });
      return;
    }
    try {
      const outcome = await submit(chosen);
      if (done.current) return;
      if (outcome === "sent") {
        done.current = true;
        haptics.notify("success");
        setSent(true);
        return;
      }
      showToast({
        message: outcome === "already" ? copy.already : copy.invalid,
        tone: "info",
      });
      onDismiss();
    } catch (error) {
      if (done.current) return;
      haptics.notify("error");
      showToast({
        message: describeApiError(error).serverMessage ?? copy.failed,
        tone: "danger",
      });
    }
  };

  if (ownTarget && !sent) {
    return <InvalidTarget kind={kind} onDismiss={onDismiss} />;
  }

  if (sent) {
    return (
      <SheetScreen title={copy.titles[kind]} onDismiss={onDismiss}>
        <ReportSent kind={kind} blockTarget={blockTarget} onDone={onDismiss} />
      </SheetScreen>
    );
  }

  return (
    <SheetScreen
      title={copy.titles[kind]}
      onDismiss={onDismiss}
      closeLabel={copy.cancel}
      trailing={
        <Button
          label={copy.submit}
          size="small"
          loading={pending}
          disabled={reason === null || !online}
          onPress={onSubmit}
          testID="report-submit"
        />
      }
    >
      {!online ? (
        <Banner tone="warning" message={moderationCopy.offline.action} />
      ) : null}
      {subject ? (
        <Text variant="subheadline" tone="secondary" numberOfLines={2}>
          {subject}
        </Text>
      ) : null}
      {quote ? (
        <View
          accessible
          accessibilityLabel={`Message: ${quote}`}
          className="rounded-md border-l-4 border-border bg-surface px-3 py-2"
        >
          <Text numberOfLines={2}>{quote}</Text>
        </View>
      ) : null}
      <Text variant="headline" accessibilityRole="header">
        {copy.questions[kind]}
      </Text>
      <ReasonList
        label={copy.reasonsLabel}
        options={reasonOptionsFor(kind)}
        value={reason}
        onChange={setReason}
        disabled={pending}
      />
    </SheetScreen>
  );
}

type ReportSentProps = {
  kind: ReportKind;
  blockTarget: { id: string; name: string | null } | null;
  onDone: () => void;
};

function ReportSent({ kind, blockTarget, onDone }: ReportSentProps) {
  const { enabled, block, pending, isBlocked } = useBlockUser();
  const [blocked, setBlocked] = useState(false);
  const alreadyBlocked = blockTarget ? isBlocked(blockTarget.id) : false;
  const canOfferBlock =
    enabled && blockTarget !== null && !alreadyBlocked && !blocked;
  const name = blockTarget?.name?.trim() || moderationCopy.block.someone;

  const onBlock = async () => {
    if (!blockTarget) return;
    if (await block(blockTarget)) setBlocked(true);
  };

  return (
    <View className="items-center gap-4 py-6" testID="report-sent">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-success-muted">
        <Icon name="check.circle" size={34} color="success" />
      </View>
      <Text
        variant="title3"
        align="center"
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
      >
        {copy.thanks[kind]}
      </Text>
      {canOfferBlock ? (
        <View className="w-full gap-2">
          <Text tone="secondary" align="center">
            {copy.alsoBlock}
          </Text>
          <Button
            label={moderationCopy.block.blockName(name)}
            variant="tinted"
            icon="block"
            fullWidth
            loading={pending}
            onPress={onBlock}
          />
        </View>
      ) : null}
      {blocked ? (
        <Text tone="secondary" align="center">
          {moderationCopy.block.blocked(name)}
        </Text>
      ) : null}
      <Button label={copy.done} fullWidth onPress={onDone} />
    </View>
  );
}
