import { schnorr } from "@noble/curves/secp256k1.js";
import { createBuzzMapper } from "./mapping.js";

/** Verify the NIP-01 event id and BIP-340 signature before admitting relay data. */
export const mapBuzzEvent = createBuzzMapper(schnorr.verify);

export {
  CHANNEL_MESSAGE_KIND,
  COLLECTOR,
  MAX_CONTENT_CHARS,
  MAX_FUTURE_SECONDS,
  MAX_SERIALIZED_CHARS,
  MAX_TAG_ITEM_CHARS,
  MAX_TAG_ITEMS,
  MAX_TAGS,
  createBuzzMapper,
  nostrEventId,
  type BuzzCollectionContext,
  type BuzzMappingResult,
  type BuzzRefusal,
  type SchnorrVerify,
} from "./mapping.js";
export {
  ALERT_BACKOFF_MS,
  ALERT_REFUSALS,
  ALERTS_PER_HOUR,
  HELD_ALERTS_KEY,
  ONE_SHOT_RETENTION_MS,
  alertMessage,
  applyAlerts,
  dueAlerts,
  emptyAlertState,
  markDelivered,
  markFailed,
  type AlertApplyOptions,
  type AlertDelivery,
  type AlertParamKind,
  type AlertRecord,
  type AlertRefusal,
  type AlertRequest,
  type AlertState,
  type AlertTemplate,
  type AlertTemplates,
  type UnsignedChannelMessage,
} from "./alerts.js";
export { HOMER_ALERT_TEMPLATES } from "./alert-templates.js";
export {
  BuzzChannelCatalog,
  CHANNEL_METADATA_KIND,
  MAX_CHANNELS,
  MAX_LABEL_CHARS,
  channelAdmission,
  parseBuzzChannelSnapshot,
  type BuzzChannelEntry,
  type BuzzChannelSnapshot,
  type BuzzChannelStore,
  type ChannelAdmission,
} from "./catalog.js";
