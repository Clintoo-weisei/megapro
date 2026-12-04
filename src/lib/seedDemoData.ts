import { collection, doc, getDoc, serverTimestamp, writeBatch, type DocumentReference } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';

export const DEMO_ACCOUNT_RECORDS = [
  {
    id: 'demo-acc-001',
    accountCode: 'MP-DEMO-001',
    advertiserName: 'Elena Vance Atelier',
    businessIdentifier: 'AUTH-NY-1001',
    email: 'elena.demo01@example.com',
    status: 'ACTIVE',
    verificationStatus: 'VERIFIED_MANUAL',
    availabilityStatus: 'AVAILABLE',
    primaryState: 'NY',
    primaryCity: 'New York City',
    targetZip: '10019',
    tokenBalance: 20,
    notes: 'Demonstration Record 1/10 — Authorized NYC adult advertiser profile (Manual Verification Confirmed).',
  },
  {
    id: 'demo-acc-002',
    accountCode: 'MP-DEMO-002',
    advertiserName: 'Camila Luxe Concierge',
    businessIdentifier: 'AUTH-CA-1002',
    email: 'camila.demo02@example.com',
    status: 'ACTIVE',
    verificationStatus: 'VERIFIED_MANUAL',
    availabilityStatus: 'AVAILABLE',
    primaryState: 'CA',
    primaryCity: 'Los Angeles',
    targetZip: '90069',
    tokenBalance: 23,
    notes: 'Demonstration Record 2/10 — Authorized West Coast campaign account.',
  },
  {
    id: 'demo-acc-003',
    accountCode: 'MP-DEMO-003',
    advertiserName: 'Sophia Sterling Booking',
    businessIdentifier: 'AUTH-FL-1003',
    email: 'sophia.demo03@example.com',
    status: 'ACTIVE',
    verificationStatus: 'VERIFIED_MANUAL',
    availabilityStatus: 'AVAILABLE',
    primaryState: 'FL',
    primaryCity: 'Miami',
    targetZip: '33131',
    tokenBalance: 48,
    notes: 'Demonstration Record 3/10 — Brickell/Miami authorized profile.',
  },
  {
    id: 'demo-acc-004',
    accountCode: 'MP-DEMO-004',
    advertiserName: 'Nadia Monroe Independent',
    businessIdentifier: 'AUTH-TX-1004',
    email: 'nadia.demo04@example.com',
    status: 'PENDING_VERIFICATION',
    verificationStatus: 'PENDING_CONFIRMATION',
    availabilityStatus: 'PAUSED',
    primaryState: 'TX',
    primaryCity: 'Houston',
    targetZip: '77002',
    tokenBalance: 30,
    notes: 'Demonstration Record 4/10 — Awaiting advertiser confirmation email check.',
  },
  {
    id: 'demo-acc-005',
    accountCode: 'MP-DEMO-005',
    advertiserName: 'Valerie Cross Studio',
    businessIdentifier: 'AUTH-IL-1005',
    email: 'valerie.demo05@example.com',
    status: 'PENDING_APPROVAL',
    verificationStatus: 'PENDING_CONFIRMATION',
    availabilityStatus: 'PAUSED',
    primaryState: 'IL',
    primaryCity: 'Chicago',
    targetZip: '60611',
    tokenBalance: 100,
    notes: 'Demonstration Record 5/10 — Queued in administrator approval checkpoint.',
  },
  {
    id: 'demo-acc-006',
    accountCode: 'MP-DEMO-006',
    advertiserName: 'Sienna Brooks LLC',
    businessIdentifier: 'AUTH-NV-1006',
    email: 'sienna.demo06@example.com',
    status: 'ACTIVE',
    verificationStatus: 'VERIFIED_MANUAL',
    availabilityStatus: 'AVAILABLE',
    primaryState: 'NV',
    primaryCity: 'Las Vegas',
    targetZip: '89109',
    tokenBalance: 37,
    notes: 'Demonstration Record 6/10 — Las Vegas Strip authorized campaign account.',
  },
  {
    id: 'demo-acc-007',
    accountCode: 'MP-DEMO-007',
    advertiserName: 'Maya Chen Collective',
    businessIdentifier: 'AUTH-GA-1007',
    email: 'maya.demo07@example.com',
    status: 'SUSPENDED',
    verificationStatus: 'UNVERIFIED',
    availabilityStatus: 'RESTRICTED',
    primaryState: 'GA',
    primaryCity: 'Atlanta',
    targetZip: '30308',
    tokenBalance: 64,
    notes: 'Demonstration Record 7/10 — Paused pending updated advertiser compliance attestation.',
  },
  {
    id: 'demo-acc-008',
    accountCode: 'MP-DEMO-008',
    advertiserName: 'Chloe Laurent Media',
    businessIdentifier: 'AUTH-WA-1008',
    email: 'chloe.demo08@example.com',
    status: 'ACTIVE',
    verificationStatus: 'VERIFIED_MANUAL',
    availabilityStatus: 'AVAILABLE',
    primaryState: 'WA',
    primaryCity: 'Seattle',
    targetZip: '98101',
    tokenBalance: 15,
    notes: 'Demonstration Record 8/10 — Seattle downtown authorized profile.',
  },
  {
    id: 'demo-acc-009',
    accountCode: 'MP-DEMO-009',
    advertiserName: 'Jade Mercer Consulting',
    businessIdentifier: 'AUTH-AZ-1009',
    email: 'jade.demo09@example.com',
    status: 'FAILED',
    verificationStatus: 'REJECTED',
    availabilityStatus: 'RESTRICTED',
    primaryState: 'AZ',
    primaryCity: 'Scottsdale',
    targetZip: '85251',
    tokenBalance: 52,
    notes: 'Demonstration Record 9/10 — Registration sync rejected due to incomplete business documentation.',
  },
  {
    id: 'demo-acc-010',
    accountCode: 'MP-DEMO-010',
    advertiserName: 'Isabella Cruz Boutique',
    businessIdentifier: 'AUTH-PA-1010',
    email: 'isabella.demo10@example.com',
    status: 'DISABLED',
    verificationStatus: 'VERIFIED_MANUAL',
    availabilityStatus: 'PAUSED',
    primaryState: 'PA',
    primaryCity: 'Philadelphia',
    targetZip: '19103',
    tokenBalance: 85,
    notes: 'Demonstration Record 10/10 — Voluntarily deactivated for seasonal pause.',
  },
] as const;

async function getCreatedAtIfExists(ref: DocumentReference): Promise<unknown | null> {
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return data.createdAt || null;
    }
  } catch {
    // Document does not exist yet or unreadable before creation
  }
  return null;
}

export async function seedTenAuthorizedDemoRecords(ownerId: string, actorEmail: string): Promise<void> {
  const nowIso = new Date().toISOString();
  const ns = ownerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 12);
  const accDocId = (baseId: string) => `${ns}-${baseId}`;
  const adDocId = (baseId: string) => `${ns}-${baseId}`;

  try {
    // Batch 1: Accounts (must exist before advertisements reference them)
    const accRefs = DEMO_ACCOUNT_RECORDS.map((acc) => doc(db, 'advertiser_accounts', accDocId(acc.id)));
    const existingAccCreatedAts = await Promise.all(accRefs.map((ref) => getCreatedAtIfExists(ref)));

    const batch1 = writeBatch(db);
    DEMO_ACCOUNT_RECORDS.forEach((acc, i) => {
      batch1.set(accRefs[i], {
        ownerId,
        accountCode: acc.accountCode,
        advertiserName: acc.advertiserName,
        businessIdentifier: acc.businessIdentifier,
        email: acc.email,
        status: acc.status,
        verificationStatus: acc.verificationStatus,
        availabilityStatus: acc.availabilityStatus,
        primaryState: acc.primaryState,
        primaryCity: acc.primaryCity,
        targetZip: acc.targetZip,
        environment: 'demo_sandbox',
        tokenBalance: acc.tokenBalance,
        profileTokenPrefix: `mm_int_${acc.accountCode.toLowerCase()}`,
        notes: acc.notes,
        lastSyncedAt: nowIso,
        createdAt: existingAccCreatedAts[i] || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch1.commit();

    // Batch 2: Ads, Templates, Locations, Email Connections, Automation, Approvals, Tokens, Audit Logs
    const batch2 = writeBatch(db);

    const demoAds = [
      {
        id: 'demo-ad-001',
        title: 'Midtown Evening Companion — Midtown East NYC',
        category: 'WOMEN SEEK MEN',
        description:
          'Refined dinner and social companion available in Midtown Manhattan. Verified adult advertiser. Please review schedule and message via authorized contact channel.',
        accountId: accDocId('demo-acc-001'),
        accountCode: 'MP-DEMO-001',
        targetState: 'NY',
        targetCity: 'New York City',
        targetZip: '10019',
        status: 'PUBLISHED_CONFIRMED',
        publishMode: 'MANUAL_HANDOFF',
        confirmationRef: 'CONF-DEMO-NY-88412',
      },
      {
        id: 'demo-ad-002',
        title: 'West Hollywood Sunset Social — Private Inquiries',
        category: 'WOMEN SEEK MEN',
        description:
          'Available for upscale evening engagements in West Hollywood & Beverly Hills. All bookings confirmed directly with authorized advertiser desk.',
        accountId: accDocId('demo-acc-002'),
        accountCode: 'MP-DEMO-002',
        targetState: 'CA',
        targetCity: 'Los Angeles',
        targetZip: '90069',
        status: 'MANUAL_PUBLISH_REQUIRED',
        publishMode: 'MANUAL_HANDOFF',
        confirmationRef: '',
      },
      {
        id: 'demo-ad-003',
        title: 'Brickell Waterfront Weekend Availability',
        category: 'WOMEN SEEK MEN',
        description:
          'Miami Brickell & South Beach independent companion. Clean, discreet, and verified adult advertiser listing awaiting final administrator sign-off.',
        accountId: accDocId('demo-acc-003'),
        accountCode: 'MP-DEMO-003',
        targetState: 'FL',
        targetCity: 'Miami',
        targetZip: '33131',
        status: 'PENDING_APPROVAL',
        publishMode: 'MANUAL_HANDOFF',
        confirmationRef: '',
      },
      {
        id: 'demo-ad-004',
        title: 'Las Vegas Strip Executive Dinner & Events',
        category: 'WOMEN SEEK MEN',
        description:
          'Draft listing for Las Vegas weekend conventions and fine dining engagements. Ready for manual editorial review before submission.',
        accountId: accDocId('demo-acc-006'),
        accountCode: 'MP-DEMO-006',
        targetState: 'NV',
        targetCity: 'Las Vegas',
        targetZip: '89109',
        status: 'DRAFT',
        publishMode: 'MANUAL_HANDOFF',
        confirmationRef: '',
      },
      {
        id: 'demo-ad-005',
        title: 'Seattle Downtown Arts & Dining Companion',
        category: 'WOMEN SEEK MEN',
        description:
          'Available in Downtown Seattle and Bellevue. Confirmed manual publish record on authorized adult directory.',
        accountId: accDocId('demo-acc-008'),
        accountCode: 'MP-DEMO-008',
        targetState: 'WA',
        targetCity: 'Seattle',
        targetZip: '98101',
        status: 'PUBLISHED_CONFIRMED',
        publishMode: 'MANUAL_HANDOFF',
        confirmationRef: 'CONF-DEMO-WA-33910',
      },
    ];

    const adRefs = demoAds.map((ad) => doc(db, 'advertisements', adDocId(ad.id)));
    const adCreatedAts = await Promise.all(adRefs.map((ref) => getCreatedAtIfExists(ref)));
    demoAds.forEach((ad, i) => {
      // Non-admin owners cannot update ads that are already PUBLISHED_CONFIRMED / REJECTED; skip if locked
      if (adCreatedAts[i] && (ad.status === 'PUBLISHED_CONFIRMED' || ad.status === 'REJECTED')) {
        return;
      }
      batch2.set(adRefs[i], {
        ownerId,
        title: ad.title,
        category: ad.category,
        description: ad.description,
        accountId: ad.accountId,
        accountCode: ad.accountCode,
        targetState: ad.targetState,
        targetCity: ad.targetCity,
        targetZip: ad.targetZip,
        imageUrls: [],
        status: ad.status,
        publishMode: ad.publishMode,
        confirmationRef: ad.confirmationRef,
        environment: 'demo_sandbox',
        createdAt: adCreatedAts[i] || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const tplRef = doc(db, 'advertisement_templates', `${ns}-demo-tpl-001`);
    const tplCreatedAt = await getCreatedAtIfExists(tplRef);
    batch2.set(tplRef, {
      ownerId,
      name: 'Standard Metro Evening Template',
      category: 'WOMEN SEEK MEN',
      titleTemplate: '[City] Upscale Evening Companion — Verified Profile',
      descriptionTemplate:
        'Available for private dinner and social engagements in [City], [State]. Verified adult advertiser. Direct inquiries only.',
      defaultState: 'NY',
      defaultCity: 'New York City',
      createdAt: tplCreatedAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const demoLocations = [
      {
        id: 'demo-loc-001',
        campaignName: 'Northeast Flagship Metro',
        adId: adDocId('demo-ad-001'),
        accountId: accDocId('demo-acc-001'),
        stateCode: 'NY',
        stateName: 'New York',
        city: 'New York City',
        zipCode: '10019',
        lat: 40.7651,
        lng: -73.9858,
        status: 'ACTIVE',
      },
      {
        id: 'demo-loc-002',
        campaignName: 'Southern California Coast',
        adId: adDocId('demo-ad-002'),
        accountId: accDocId('demo-acc-002'),
        stateCode: 'CA',
        stateName: 'California',
        city: 'Los Angeles',
        zipCode: '90069',
        lat: 34.09,
        lng: -118.3617,
        status: 'ACTIVE',
      },
      {
        id: 'demo-loc-003',
        campaignName: 'South Florida Brickell',
        adId: adDocId('demo-ad-003'),
        accountId: accDocId('demo-acc-003'),
        stateCode: 'FL',
        stateName: 'Florida',
        city: 'Miami',
        zipCode: '33131',
        lat: 25.7617,
        lng: -80.1918,
        status: 'SCHEDULED',
      },
      {
        id: 'demo-loc-004',
        campaignName: 'Pacific Northwest Core',
        adId: adDocId('demo-ad-005'),
        accountId: accDocId('demo-acc-008'),
        stateCode: 'WA',
        stateName: 'Washington',
        city: 'Seattle',
        zipCode: '98101',
        lat: 47.6062,
        lng: -122.3321,
        status: 'ACTIVE',
      },
    ];

    const locRefs = demoLocations.map((loc) => doc(db, 'advertisement_locations', `${ns}-${loc.id}`));
    const locCreatedAts = await Promise.all(locRefs.map((ref) => getCreatedAtIfExists(ref)));
    demoLocations.forEach((loc, i) => {
      const { id: _locDocId, ...locFields } = loc;
      batch2.set(locRefs[i], {
        ownerId,
        ...locFields,
        environment: 'demo_sandbox',
        createdAt: locCreatedAts[i] || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const emailRef = doc(db, 'email_connections', `${ns}-demo-email-001`);
    const emailCreatedAt = await getCreatedAtIfExists(emailRef);
    batch2.set(emailRef, {
      ownerId,
      email: actorEmail || 'demo.ops@example.com',
      provider: 'google_gmail_oauth',
      connectionHealth: 'HEALTHY',
      verificationStatus: 'CONFIRMED',
      confirmationMessageCount: 4,
      lastCheckedAt: nowIso,
      environment: 'demo_sandbox',
      createdAt: emailCreatedAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const demoTasks = [
      {
        id: 'demo-task-001',
        name: 'Sync 10 Demo Advertiser Account Statuses',
        taskType: 'ACCOUNT_SYNC',
        targetId: accDocId('demo-acc-001'),
        status: 'COMPLETED',
        scheduleCron: '0 */4 * * *',
        retryCount: 0,
        maxRetries: 3,
        requiresManualApproval: false,
      },
      {
        id: 'demo-task-002',
        name: 'Scan Authorized Gmail Inbox for Confirmations',
        taskType: 'GMAIL_CONFIRMATION_SCAN',
        targetId: `${ns}-demo-email-001`,
        status: 'QUEUED',
        scheduleCron: '*/30 * * * *',
        retryCount: 0,
        maxRetries: 3,
        requiresManualApproval: false,
      },
      {
        id: 'demo-task-003',
        name: 'Manual Publish Checkpoint — Brickell Weekend Ad',
        taskType: 'APPROVAL_DISPATCH',
        targetId: adDocId('demo-ad-003'),
        status: 'AWAITING_APPROVAL',
        scheduleCron: 'MANUAL',
        retryCount: 0,
        maxRetries: 1,
        requiresManualApproval: true,
      },
    ];

    const taskRefs = demoTasks.map((t) => doc(db, 'automation_tasks', `${ns}-${t.id}`));
    const taskCreatedAts = await Promise.all(taskRefs.map((ref) => getCreatedAtIfExists(ref)));
    demoTasks.forEach((t, i) => {
      const { id: _taskDocId, ...taskFields } = t;
      batch2.set(taskRefs[i], {
        ownerId,
        ...taskFields,
        environment: 'demo_sandbox',
        createdAt: taskCreatedAts[i] || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    // Append-only collections must use unique document IDs on each seed/reset run
    batch2.set(doc(collection(db, 'automation_logs')), {
      ownerId,
      taskId: `${ns}-demo-task-001`,
      taskName: 'Sync 10 Demo Advertiser Account Statuses',
      taskType: 'ACCOUNT_SYNC',
      level: 'SUCCESS',
      message: 'Verified metadata sync for 10 authorized demonstration accounts (Demo Sandbox).',
      environment: 'demo_sandbox',
      createdAt: serverTimestamp(),
    });

    const aprRef = doc(db, 'approval_requests', `${ns}-demo-apr-001`);
    const aprCreatedAt = await getCreatedAtIfExists(aprRef);
    if (!aprCreatedAt) {
      batch2.set(aprRef, {
        ownerId,
        requestType: 'PUBLISH_AD',
        targetId: adDocId('demo-ad-003'),
        targetTitle: 'Brickell Waterfront Weekend Availability',
        accountCode: 'MP-DEMO-003',
        requestedByEmail: actorEmail,
        status: 'PENDING',
        environment: 'demo_sandbox',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const credGmailRef = doc(db, 'integration_credentials', `${ns}-demo-cred-gmail`);
    const credMapsRef = doc(db, 'integration_credentials', `${ns}-demo-cred-maps`);
    const credIntRef = doc(db, 'integration_credentials', `${ns}-demo-cred-internal`);
    const [credGmailAt, credMapsAt, credIntAt] = await Promise.all([
      getCreatedAtIfExists(credGmailRef),
      getCreatedAtIfExists(credMapsRef),
      getCreatedAtIfExists(credIntRef),
    ]);

    batch2.set(credGmailRef, {
      ownerId,
      label: 'Google Workspace Gmail API (Official OAuth)',
      tokenKind: 'OFFICIAL_API_CREDENTIAL',
      provider: 'GMAIL_OAUTH',
      tokenPrefix: 'oauth2-gmail',
      tokenHash: 'managed-client-oauth-memory-session',
      status: 'ACTIVE',
      health: 'HEALTHY',
      scopes: ['gmail.readonly', 'gmail.send'],
      expiresAt: 'Session-Managed',
      createdAt: credGmailAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch2.set(credMapsRef, {
      ownerId,
      label: 'Google Maps Platform (US Location Targeting)',
      tokenKind: 'OFFICIAL_API_CREDENTIAL',
      provider: 'GOOGLE_MAPS',
      tokenPrefix: 'gmp-maps-js',
      tokenHash: 'managed-vite-env-key',
      status: 'ACTIVE',
      health: 'HEALTHY',
      scopes: ['maps-javascript', 'places-new'],
      expiresAt: 'Project-Managed',
      createdAt: credMapsAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch2.set(credIntRef, {
      ownerId,
      label: 'MegaManager Internal Webhook Token (Demo)',
      tokenKind: 'INTERNAL_APP_TOKEN',
      provider: 'MEGAMANAGER_INTERNAL',
      tokenPrefix: 'mm_int_demo',
      tokenHash: 'sha256_demo_placeholder_rotate_before_prod',
      status: 'ACTIVE',
      health: 'HEALTHY',
      scopes: ['ad.draft:read', 'approval:notify'],
      expiresAt: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      createdAt: credIntAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Append-only audit log uses fresh doc ID
    batch2.set(doc(collection(db, 'audit_logs')), {
      ownerId,
      actorUid: ownerId,
      actorEmail,
      action: 'SEED_DEMO_RECORDS',
      resourceType: 'advertiser_accounts',
      resourceId: 'MP-DEMO-001..010',
      summary: 'Initialized 10 authorized demonstration test records with varied token balances in Demo Sandbox mode.',
      createdAt: serverTimestamp(),
    });

    const notifRef = doc(db, 'notifications', `${ns}-demo-notif-001`);
    const notifCreatedAt = await getCreatedAtIfExists(notifRef);
    batch2.set(notifRef, {
      ownerId,
      title: '10 Authorized Demo Records Ready',
      message: 'Demo Sandbox populated with 10 test accounts, varied token balances, sample ads, US target zones, and 1 pending approval.',
      severity: 'info',
      read: false,
      createdAt: notifCreatedAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const futureDate = new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10);
    const pastDate = new Date(Date.now() - 12 * 86400000).toISOString().slice(0, 10);
    const demoVerifications = [
      {
        id: 'demo-ver-001',
        accountId: accDocId('demo-acc-001'),
        accountCode: 'MP-DEMO-001',
        verificationType: 'AGESMART_EU',
        providerName: 'AgeSmart.eu',
        providerRefId: 'ASM-DEMO-88101',
        ageConfirmed18Plus: true,
        status: 'COMPLETED',
        verifiedAt: nowIso,
        lastCheckedAt: nowIso,
        expiresAt: futureDate,
      },
      {
        id: 'demo-ver-002',
        accountId: accDocId('demo-acc-002'),
        accountCode: 'MP-DEMO-002',
        verificationType: 'AGE_18',
        providerName: 'APPROVED_AGE_18_PROVIDER',
        providerRefId: 'AGE-DEMO-88102',
        ageConfirmed18Plus: true,
        status: 'COMPLETED',
        verifiedAt: nowIso,
        lastCheckedAt: nowIso,
        expiresAt: futureDate,
      },
      {
        id: 'demo-ver-003',
        accountId: accDocId('demo-acc-003'),
        accountCode: 'MP-DEMO-003',
        verificationType: 'AGESMART_EU',
        providerName: 'AgeSmart.eu',
        providerRefId: 'ASM-DEMO-88103',
        ageConfirmed18Plus: true,
        status: 'COMPLETED',
        verifiedAt: nowIso,
        lastCheckedAt: nowIso,
        expiresAt: futureDate,
      },
      {
        id: 'demo-ver-004',
        accountId: accDocId('demo-acc-006'),
        accountCode: 'MP-DEMO-006',
        verificationType: 'AGE_18',
        providerName: 'APPROVED_AGE_18_PROVIDER',
        providerRefId: 'AGE-DEMO-88106',
        ageConfirmed18Plus: true,
        status: 'COMPLETED',
        verifiedAt: nowIso,
        lastCheckedAt: nowIso,
        expiresAt: futureDate,
      },
      {
        id: 'demo-ver-005',
        accountId: accDocId('demo-acc-008'),
        accountCode: 'MP-DEMO-008',
        verificationType: 'AGESMART_EU',
        providerName: 'AgeSmart.eu',
        providerRefId: 'ASM-DEMO-88108',
        ageConfirmed18Plus: true,
        status: 'COMPLETED',
        verifiedAt: nowIso,
        lastCheckedAt: nowIso,
        expiresAt: futureDate,
      },
      {
        id: 'demo-ver-006',
        accountId: accDocId('demo-acc-001'),
        accountCode: 'MP-DEMO-001',
        verificationType: 'PHONE',
        providerName: 'TWILIO_VERIFY',
        providerRefId: 'VFDEMO001SMS',
        phoneMasked: '***-***-4410',
        ageConfirmed18Plus: true,
        status: 'COMPLETED',
        verifiedAt: nowIso,
        lastCheckedAt: nowIso,
      },
      {
        id: 'demo-ver-007',
        accountId: accDocId('demo-acc-004'),
        accountCode: 'MP-DEMO-004',
        verificationType: 'PHONE',
        providerName: 'TWILIO_VERIFY',
        phoneMasked: '***-***-9022',
        ageConfirmed18Plus: false,
        status: 'PENDING',
        lastCheckedAt: nowIso,
      },
      {
        id: 'demo-ver-008',
        accountId: accDocId('demo-acc-005'),
        accountCode: 'MP-DEMO-005',
        verificationType: 'KYC',
        providerName: 'AUTHORIZED_KYC_PROVIDER',
        providerRefId: 'KYC-DEMO-5505',
        ageConfirmed18Plus: false,
        kycDecisionNotes: 'Awaiting manual administrator compliance review.',
        status: 'PENDING',
        lastCheckedAt: nowIso,
      },
      {
        id: 'demo-ver-009',
        accountId: accDocId('demo-acc-007'),
        accountCode: 'MP-DEMO-007',
        verificationType: 'IDENTITY',
        providerName: 'AUTHORIZED_IDENTITY_PROVIDER',
        providerRefId: 'IDV-DEMO-7707',
        ageConfirmed18Plus: false,
        status: 'EXPIRED',
        expiresAt: pastDate,
        lastCheckedAt: nowIso,
      },
      {
        id: 'demo-ver-010',
        accountId: accDocId('demo-acc-009'),
        accountCode: 'MP-DEMO-009',
        verificationType: 'KYC',
        providerName: 'AUTHORIZED_KYC_PROVIDER',
        providerRefId: 'KYC-DEMO-9909',
        ageConfirmed18Plus: false,
        kycDecisionNotes: 'Business entity reference mismatch.',
        reviewerEmail: actorEmail,
        status: 'FAILED',
        lastCheckedAt: nowIso,
      },
    ];

    const verRefs = demoVerifications.map((v) => doc(db, 'verification_records', `${ns}-${v.id}`));
    const verCreatedAts = await Promise.all(verRefs.map((ref) => getCreatedAtIfExists(ref)));
    demoVerifications.forEach((v, i) => {
      const { id: _verDocId, ...verFields } = v;
      batch2.set(verRefs[i], {
        ownerId,
        ...verFields,
        isDemoSimulated: true,
        environment: 'demo_sandbox',
        createdAt: verCreatedAts[i] || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch2.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'demo_seed_batch');
  }
}
