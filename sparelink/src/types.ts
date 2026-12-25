export type AppView = 'landing' | 'auth' | 'workspace' | 'authority';

export type AuthMode = 'login' | 'register';

export type WorkspaceTab =
  | 'overview'
  | 'map'
  | 'identify'
  | 'incoming'
  | 'compare'
  | 'calls'
  | 'gatepass'
  | 'ratings'
  | 'verification'
  | 'approvals';

/* ---------- Factory verification (legal document reviewed by the authority) ---------- */

export type VerificationStatus = 'not_submitted' | 'pending' | 'approved' | 'rejected';

export type LegalDocType = 'gst' | 'udyam' | 'midc_allotment' | 'factory_licence' | 'trade_licence';

/** Who is on the network: a manufacturing plant, a parts dealer/supplier, or a repair shop. */
export type BusinessKind = 'factory' | 'dealer' | 'repair_shop';

export interface LegalDocument {
  docType: LegalDocType;
  docName: string;
  docMime: string;
  /** The uploaded file as a data URL (kept in the browser, never sent to the server) */
  docDataUrl: string;
  docSize: number;
}

export interface FactoryVerification extends Partial<LegalDocument> {
  status: VerificationStatus;
  submittedAt?: number;
  reviewedAt?: number;
  /** Authority's reason when a document is rejected */
  reviewNote?: string;
  /** Server-issued reference of the authority's decision */
  reviewRef?: string;
}

export interface Factory {
  id: string;
  name: string;
  area: string;
  city: string;
  regId: string;
  verified: boolean;
  /** Missing on older records: treated as 'factory'. */
  kind?: BusinessKind;
  /** Where email alerts go (optional on older records) */
  email?: string;
  /** Place query geocoded via OpenStreetMap (no API key) */
  mapQuery: string;
  /** Privacy-masked line label shown on UI */
  maskedDesk: string;
  /** Voice preset used by the AI Calling Agent representing this factory */
  agentVoice: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  specialty: string;
  /** Rupees this business can spend at once on a LINE STOPPED emergency, approved after the fact. */
  emergencyLimit?: number;
  /** Missing on pre-verified demo factories. */
  verification?: FactoryVerification;
}

export interface PartPhoto {
  id: string;
  label: string;
  imageUrl: string;
  quality: 'good' | 'warning';
  reason: string;
  brightness?: number;
  sharpness?: number;
}

/** How badly the buyer needs the part. Missing means 'planned'. */
export type Urgency = 'line_stopped' | 'today' | 'planned';

export interface AiDraft {
  partName: string;
  brand: string;
  model: string;
  dimensions: string;
  notes?: string;
  urgency?: Urgency;
  /** Rupees lost per hour while the line is stopped (optional) */
  downtimeCostPerHour?: number;
  confirmed: boolean;
}

export interface PartResponse {
  id: string;
  factoryId: string;
  partName: string;
  brand: string;
  model: string;
  dimensions: string;
  photoLabel: string;
  photoUrl: string;
  availableConfirmed: boolean;
  contactStatus: 'Not Requested' | 'SpareLink Team Notified';
  contactNote?: string;
  submittedAt: string;
  /** Price in rupees set by the supplier (0 = no charge). Missing on older offers. */
  price?: number;
  /** How the supplier wants to be paid. */
  askTerms?: PaymentTerms;
  askAdvancePct?: number;
}

/** A purchase above the buyer's emergency limit, waiting for (or carrying) the authority's decision. */
export interface PurchaseApproval {
  respId: string;
  price: number;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: number;
  decidedAt?: number;
  decidedBy?: string;
  note?: string;
  /** The payment plan the authority approved */
  terms?: PaymentTerms;
  advancePct?: number;
}

export interface SparePartRequest {
  id: string;
  requesterId: string;
  partName: string;
  brand: string;
  model: string;
  dimensions: string;
  notes?: string;
  photoLabel: string;
  photoUrl: string;
  status: 'Broadcasted to Verified Factories' | 'Response Received';
  broadcastCount: number;
  /** Factories that were notified of this request */
  notifiedFactoryIds?: string[];
  /** Factories that removed this transaction from their own history */
  hiddenFor?: string[];
  createdAt: string;
  /** Real timestamp (ms) used by the downtime clock. Missing on older requests. */
  createdAtMs?: number;
  urgency?: Urgency;
  downtimeCostPerHour?: number;
  /** Set when the price needed the buyer's senior authority to approve it. */
  approval?: PurchaseApproval;
  responses: PartResponse[];
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  unread: boolean;
  tab: WorkspaceTab;
  timeLabel: string;
  /** Which factory this notification is for. Missing = shown to everyone (legacy). */
  factoryId?: string;
}

export interface CallMessage {
  id: string;
  role: 'caller' | 'agent';
  text: string;
  timestamp: string;
}

export interface CallSummary {
  availabilityStatus: string;
  confirmedModel: string;
  estimatedPickup: string;
  keyPoints: string[];
  recommendedAction: string;
}

export type CallLanguage = 'en' | 'hi' | 'mr';

export interface CallLog {
  id: string;
  callerFactoryId: string;
  targetFactoryId: string;
  partModel: string;
  partName: string;
  durationSec: number;
  endedAt: string;
  messages: CallMessage[];
  summary: CallSummary | null;
  language?: CallLanguage;
}

/* ---------- AI identification, OCR and comparison ---------- */

export interface IdentificationAlternative {
  brand: string;
  model: string;
  reason: string;
}

export interface IdentificationResult {
  partName: string;
  category: string;
  brand: string;
  model: string;
  dimensions: string;
  dimensionsBasis: 'catalog' | 'measured_estimate' | 'not_found';
  confidence: number;
  markingsRead: string[];
  evidence: string[];
  warnings: string[];
  alternatives: IdentificationAlternative[];
  photoCount: number;
  analyzedAt: string;
}

export interface OcrResult {
  lines: string[];
  partNumbers: string[];
  brandsDetected: string[];
  legible: boolean;
  notes: string;
  scannedAt: string;
}

export type CompareVerdict = 'exact_match' | 'compatible_variant' | 'risky' | 'mismatch';

export interface CompareDifference {
  attribute: string;
  requested: string;
  offered: string;
  impact: 'none' | 'minor' | 'critical';
  note: string;
}

export interface CompareAnalysis {
  verdict: CompareVerdict;
  compatibilityScore: number;
  summary: string;
  differences: CompareDifference[];
  recommendation: string;
  preInstallChecks: string[];
  usedPhotos: boolean;
  analyzedAt: string;
}

/* ---------- Gate passes ---------- */

export interface GatePass {
  id: string;
  token: string;
  reqId: string;
  respId: string;
  supplierFactoryId: string;
  buyerFactoryId: string;
  partModel: string;
  partName: string;
  quantity: number;
  pickupPerson: string;
  vehicle: string;
  issuedAt: number;
  expiresAt: number;
  collectedAt?: number;
  rated?: boolean;
  /** Signed agreement between buyer and supplier (price, payment, approval). */
  contract?: DealContract;
}

export type PaymentTerms = 'pay_now' | 'advance' | 'on_collection';
export type PaymentMode = 'upi' | 'bank' | 'cash';

/** The signed fields. Changing any of them makes the signature check fail. */
export interface ContractPayload {
  no: string;
  passId: string;
  supplier: string;
  buyer: string;
  part: string;
  qty: number;
  price: number;
  terms: PaymentTerms;
  advancePct: number;
  paid: number;
  mode: PaymentMode;
  ref: string;
  approvedBy: string;
  basis: 'emergency_limit' | 'manual' | 'not_needed';
  iat: number;
}

export interface DealContract {
  payload: ContractPayload;
  sig: string;
}

/* ---------- Ratings & reliability ---------- */

export type StockAccuracy = 'as_described' | 'minor_difference' | 'not_as_described';

export interface FactoryRating {
  id: string;
  factoryId: string;
  byFactoryId: string;
  passId?: string;
  stars: number;
  accuracy: StockAccuracy;
  onTime: boolean;
  comment: string;
  createdAt: number;
}

export interface AppState {
  view: AppView;
  authMode: AuthMode;
  wsTab: WorkspaceTab;
  sidebarCollapsed: boolean;
  currentFactoryId: string;
  selectedCompareRequestId: string | null;
  selectedCompareResponseId: string | null;
  factories: Factory[];
  photos: PartPhoto[];
  aiDraft: AiDraft;
  requests: SparePartRequest[];
  notifications: AppNotification[];
  callLogs: CallLog[];
  identification: IdentificationResult | null;
  ocrResults: Record<string, OcrResult>;
  comparisons: Record<string, CompareAnalysis>;
  gatePasses: GatePass[];
  ratings: FactoryRating[];
}
