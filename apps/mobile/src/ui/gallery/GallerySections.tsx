import { ApiError } from "@marketplace/api-client";
import { type ReactNode, useState } from "react";
import { View } from "react-native";
import { type ColorToken, colors, textStyles, useColorTokens } from "@/theme";
import { Avatar } from "../Avatar";
import { Badge } from "../Badge";
import { Banner, OfflineBanner } from "../Banner";
import { Button } from "../Button";
import { Card } from "../Card";
import { Chip, FilterChip } from "../Chip";
import { MoreButton } from "../ContextMenu";
import { EmptyState } from "../EmptyState";
import { ErrorState } from "../ErrorState";
import { GlassSurface } from "../GlassSurface";
import { Icon } from "../Icon";
import { IconButton } from "../IconButton";
import { ListRow, ListSection, ToggleRow } from "../List";
import { HeartButton, ListingCard, ListingGridSkeleton } from "../ListingCard";
import { confirm, showActionMenu } from "../overlay/dialogs";
import { showToast } from "../overlay/store";
import { type QueryLike, QueryState } from "../QueryState";
import { SearchField } from "../SearchField";
import { SegmentedControl } from "../SegmentedControl";
import { SkeletonList, SkeletonText } from "../Skeleton";
import { Text } from "../Text";
import { TextField } from "../TextField";

const noop = () => undefined;

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text variant="title3" className="px-4">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Padded({ children }: { children: ReactNode }) {
  return <View className="gap-3 px-4">{children}</View>;
}

const swatches = Object.keys(colors.light) as ColorToken[];

const sampleQuery = <T,>(overrides: Partial<QueryLike<T>>): QueryLike<T> => ({
  status: "pending",
  data: undefined,
  error: null,
  fetchStatus: "fetching",
  refetch: () => undefined,
  ...overrides,
});

const serverError = new ApiError({
  kind: "http",
  route: "/listings",
  status: 503,
});

const menuActions = [
  { key: "share", label: "Share", icon: "share" as const, onPress: noop },
  { key: "report", label: "Report", icon: "flag" as const, onPress: noop },
  {
    key: "delete",
    label: "Delete",
    icon: "trash" as const,
    destructive: true,
    onPress: noop,
  },
];

export function GallerySections() {
  const tokens = useColorTokens();
  const [email, setEmail] = useState("ana@example");
  const [password, setPassword] = useState("secret");
  const [search, setSearch] = useState("bike");
  const [segment, setSegment] = useState<"listings" | "users" | "messages">(
    "listings",
  );
  const [filter, setFilter] = useState(true);
  const [toggle, setToggle] = useState(true);
  const [favorited, setFavorited] = useState(false);

  return (
    <View className="gap-8 bg-bg py-6">
      <Block title="Typography">
        <Padded>
          {(Object.keys(textStyles) as (keyof typeof textStyles)[]).map(
            (variant) => (
              <Text key={variant} variant={variant}>
                {variant}
              </Text>
            ),
          )}
          <Text tone="secondary">Secondary label</Text>
          <Text tone="tertiary">Tertiary label</Text>
          <Text tone="tint">Tint link</Text>
        </Padded>
      </Block>

      <Block title="Colors">
        <View className="flex-row flex-wrap gap-2 px-4">
          {swatches.map((token) => (
            <View key={token} className="w-[72px] items-center gap-1">
              <View
                className="h-10 w-10 rounded-md border border-separator"
                style={{ backgroundColor: tokens[token] }}
              />
              <Text variant="caption2" tone="secondary" numberOfLines={1}>
                {token}
              </Text>
            </View>
          ))}
        </View>
      </Block>

      <Block title="Buttons">
        <Padded>
          <Button label="Filled" onPress={noop} />
          <Button label="Tinted" variant="tinted" icon="share" />
          <Button label="Plain" variant="plain" />
          <Button label="Delete listing" variant="destructive" icon="trash" />
          <Button label="Publishing…" loading />
          <Button label="Disabled" disabled />
          <View className="flex-row gap-2">
            <Button label="Small" size="small" />
            <Button label="Large" size="large" />
          </View>
          <Button label="Full width" fullWidth />
          <View className="flex-row gap-2">
            <IconButton icon="share" accessibilityLabel="Share" />
            <IconButton
              icon="heart"
              variant="tinted"
              accessibilityLabel="Favorite"
            />
            <IconButton icon="plus" variant="filled" accessibilityLabel="Add" />
            <IconButton
              icon="close"
              variant="glass"
              accessibilityLabel="Close"
            />
            <MoreButton actions={menuActions} />
          </View>
        </Padded>
      </Block>

      <Block title="Fields">
        <Padded>
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            error="Enter a valid email."
            keyboardType="email-address"
            clearable
          />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            secure
            helper="At least 8 characters."
          />
          <TextField label="City" placeholder="Sofia" disabled />
          <SearchField
            value={search}
            onChangeText={setSearch}
            placeholder="Search listings"
          />
          <SegmentedControl
            accessibilityLabel="Report type"
            value={segment}
            onChange={setSegment}
            segments={[
              { value: "listings", label: "Listings" },
              { value: "users", label: "Users" },
              { value: "messages", label: "Messages" },
            ]}
          />
          <View className="flex-row flex-wrap gap-2">
            <FilterChip
              label="Electronics"
              selected={filter}
              onToggle={setFilter}
            />
            <FilterChip label="Under €50" selected={false} onToggle={noop} />
            <Chip label="Sofia" onRemove={noop} />
            <Chip label="Newest" icon="sort" />
          </View>
        </Padded>
      </Block>

      <Block title="Lists">
        <ListSection header="Account" footer="Signed in as ana@example.com.">
          <ListRow title="Edit profile" icon="person" onPress={noop} />
          <ListRow
            title="Appearance"
            icon="settings"
            value="System"
            onPress={noop}
          />
          <ToggleRow
            title="Show my city"
            icon="location"
            value={toggle}
            onValueChange={setToggle}
          />
          <ListRow title="Log out" icon="logout" destructive onPress={noop} />
        </ListSection>
      </Block>

      <Block title="Cards">
        <Padded>
          <Card className="gap-1">
            <Text variant="headline">Card</Text>
            <Text tone="secondary">A surface for grouped content.</Text>
          </Card>
          <View className="flex-row gap-4">
            <ListingCard
              title="Road bike, size M, barely used"
              price={1200}
              city="Sofia"
              onPress={noop}
              menuActions={menuActions}
              badge={<Badge label="New" tone="tint" />}
              accessory={
                <HeartButton favorited={favorited} onToggle={setFavorited} />
              }
            />
            <ListingCard
              title="Desk lamp"
              price={null}
              city="Plovdiv"
              onPress={noop}
              accessory={<HeartButton favorited onToggle={noop} />}
            />
          </View>
          <View className="flex-row items-center gap-4">
            <Avatar name="Ana Petrova" size="small" />
            <Avatar name="Ana Petrova" />
            <Avatar name="Georgi" size="large" />
            <View>
              <Icon name="chat" size={28} />
              <View className="absolute -top-1 -right-2">
                <Badge count={3} />
              </View>
            </View>
            <Badge count={120} />
            <Badge dot />
            <Badge label="Main" tone="success" />
          </View>
        </Padded>
      </Block>

      <Block title="Feedback">
        <Padded>
          <Banner
            tone="info"
            message="A new version of MarketPlace is available."
            onDismiss={noop}
          />
          <Banner
            tone="success"
            message="Your listing is live."
            action={{ label: "Share", onPress: noop }}
          />
          <Banner
            tone="danger"
            title="Couldn't publish"
            message="Your photos are saved. Try again."
          />
        </Padded>
        <OfflineBanner />
        <Padded>
          <Button
            label="Show toast"
            variant="tinted"
            onPress={() =>
              showToast({
                message: "Removed from favorites.",
                action: { label: "Undo", onPress: noop },
              })
            }
          />
          <Button
            label="Show success toast"
            variant="tinted"
            onPress={() =>
              showToast({ message: "Listing updated.", tone: "success" })
            }
          />
          <Button
            label="Confirm dialog"
            variant="tinted"
            onPress={() =>
              confirm({
                title: "Delete this listing?",
                message: "This can't be undone.",
                confirmLabel: "Delete",
                destructive: true,
              })
            }
          />
          <Button
            label="Action menu"
            variant="tinted"
            onPress={() =>
              showActionMenu({ title: "Road bike", actions: menuActions })
            }
          />
          <GlassSurface className="p-4">
            <Text variant="headline">Glass surface</Text>
            <Text tone="secondary">For navigation and controls only.</Text>
          </GlassSurface>
        </Padded>
      </Block>

      <Block title="States">
        <Card padded={false} className="mx-4 overflow-hidden">
          <EmptyState
            icon="heart"
            title="No favorites yet"
            body="Tap the heart on any listing to save it here."
            action={{ label: "Browse", onPress: noop }}
          />
        </Card>
        <Card padded={false} className="mx-4 overflow-hidden">
          <ErrorState error={serverError} onRetry={noop} />
        </Card>
        <Card padded={false} className="mx-4 overflow-hidden">
          <QueryState query={sampleQuery<string>({ fetchStatus: "paused" })}>
            {(data) => <Text>{data}</Text>}
          </QueryState>
        </Card>
        <QueryState
          query={sampleQuery<string>({
            status: "success",
            data: "Cached content stays visible while offline.",
            fetchStatus: "paused",
          })}
        >
          {(data) => <Text className="px-4">{data}</Text>}
        </QueryState>
        <SkeletonList rows={3} avatar />
        <View className="px-4">
          <SkeletonText lines={3} />
        </View>
        <ListingGridSkeleton count={2} />
      </Block>
    </View>
  );
}
