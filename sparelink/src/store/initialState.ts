import { AppState } from '../types';

export const STORAGE_KEY = 'sparelink_platform_v3_nagpur';

export const ASSETS = {
  bearingCore: '/src/assets/images/bearing_skf_6205_1797664820230.jpg',
  bearingSealed: '/src/assets/images/bearing_skf_6205_2rs_1797664821251.jpg',
  bearingHousing: '/src/assets/images/bearing_housing_front_1797664821638.jpg',
  bearingBlurry: '/src/assets/images/bearing_blurry_lowlight_1797664822693.jpg',
} as const;

export const INITIAL_STATE: AppState = {
  view: 'landing',
  authMode: 'login',
  wsTab: 'overview',
  sidebarCollapsed: false,
  currentFactoryId: 'fac-a',
  selectedCompareRequestId: 'req-1',
  selectedCompareResponseId: 'resp-1',
  factories: [
    {
      id: 'fac-a',
      name: 'Vidarbha Precision Gears Pvt. Ltd.',
      area: 'Hingna MIDC',
      city: 'Nagpur',
      regId: 'MH-NGP-4821',
      verified: true,
      mapQuery: 'Hingna MIDC, Nagpur, Maharashtra, India',
      maskedDesk: 'SpareLink Relay · Line A1',
      agentVoice: 'Charon',
      specialty: 'Gearboxes, Shafts & Machining',
    },
    {
      id: 'fac-b',
      name: 'Orange City Bearings & Drives Ltd.',
      area: 'Butibori MIDC',
      city: 'Nagpur',
      regId: 'MH-BTB-9014',
      verified: true,
      mapQuery: 'Butibori MIDC, Nagpur, Maharashtra, India',
      maskedDesk: 'SpareLink Relay · Line B2',
      agentVoice: 'Kore',
      specialty: 'OEM Bearings, Seals & Power Drives',
    },
    {
      id: 'fac-c',
      name: 'Deccan Stamping & Automation',
      area: 'Kalmeshwar MIDC',
      city: 'Nagpur',
      regId: 'MH-KLM-3310',
      verified: false,
      mapQuery: 'Kalmeshwar MIDC, Nagpur, Maharashtra, India',
      maskedDesk: 'SpareLink Relay · Pending',
      agentVoice: 'Puck',
      specialty: 'Press Tooling & Sensors',
    },
    {
      id: 'fac-d',
      name: 'Central India Hydraulics & Motors',
      area: 'MIHAN Industrial Area',
      city: 'Nagpur',
      regId: 'MH-MHN-7742',
      verified: true,
      mapQuery: 'MIHAN Industrial Area, Nagpur, Maharashtra, India',
      maskedDesk: 'SpareLink Relay · Line M4',
      agentVoice: 'Zephyr',
      specialty: 'Hydraulic Pumps, Valves & Motors',
    },
  ],
  photos: [
    {
      id: 'p1',
      label: 'Bearing_Housing_Front.jpg',
      imageUrl: ASSETS.bearingHousing,
      quality: 'good',
      reason: 'Sharp focus & clear stamped code',
      brightness: 118,
      sharpness: 38,
    },
  ],
  aiDraft: {
    partName: 'Deep Groove Ball Bearing',
    brand: 'SKF',
    model: 'SKF 6205',
    dimensions: '25 x 52 x 15 mm',
    notes: 'Urgent line-down replacement needed for gearbox output shaft in Hingna MIDC.',
    confirmed: false,
  },
  requests: [
    {
      id: 'req-1',
      requesterId: 'fac-a',
      partName: 'Deep Groove Ball Bearing',
      brand: 'SKF',
      model: 'SKF 6205',
      dimensions: '25 x 52 x 15 mm',
      notes: 'Open or shielded variant acceptable if housing clearance matches.',
      photoLabel: 'Bearing_Housing_Front.jpg',
      photoUrl: ASSETS.bearingCore,
      status: 'Response Received',
      broadcastCount: 2,
      createdAt: '2 hours ago',
      responses: [
        {
          id: 'resp-1',
          factoryId: 'fac-b',
          partName: 'Sealed Deep Groove Ball Bearing',
          brand: 'SKF',
          model: 'SKF 6205-2RS',
          dimensions: '25 x 52 x 15 mm',
          photoLabel: 'Butibori_Store_6205_2RS.jpg',
          photoUrl: ASSETS.bearingSealed,
          availableConfirmed: true,
          contactStatus: 'Not Requested',
          submittedAt: '48 min ago',
        },
      ],
    },
  ],
  notifications: [
    {
      id: 'n1',
      title: 'Available Part Uploaded',
      body: 'Orange City Bearings (Butibori MIDC, Nagpur) responded to SKF 6205.',
      unread: true,
      tab: 'compare',
      timeLabel: '48m ago',
    },
    {
      id: 'n2',
      title: 'Dimension Check Needed',
      body: 'Verify 2RS seal clearance or launch the AI Calling Agent before pickup.',
      unread: true,
      tab: 'compare',
      timeLabel: '45m ago',
    },
  ],
  callLogs: [],
};

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...INITIAL_STATE,
      ...parsed,
      factories:
        Array.isArray(parsed.factories) && parsed.factories.length > 0
          ? parsed.factories
          : INITIAL_STATE.factories,
      photos: Array.isArray(parsed.photos) ? parsed.photos : INITIAL_STATE.photos,
      requests: Array.isArray(parsed.requests) ? parsed.requests : INITIAL_STATE.requests,
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : INITIAL_STATE.notifications,
      callLogs: Array.isArray(parsed.callLogs) ? parsed.callLogs : [],
      aiDraft: parsed.aiDraft ?? INITIAL_STATE.aiDraft,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors for large uploaded image data URLs
  }
}
