-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "UserVehicleProfile" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "course" TEXT NOT NULL,
    "semester" TEXT NOT NULL,
    "faculty" TEXT,
    "rollNo" TEXT NOT NULL,
    "email" TEXT,
    "emailVerifiedAt" TIMESTAMP(3),
    "password" TEXT NOT NULL,
    "vehicleNo" TEXT NOT NULL,
    "license" TEXT,
    "rcPhoto" TEXT NOT NULL,
    "idCardFront" TEXT NOT NULL,
    "idCardBack" TEXT NOT NULL,
    "profilePhoto" TEXT,
    "lastLogin" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "buildingId" TEXT,

    CONSTRAINT "UserVehicleProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentEmailOtp" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "rollNo" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentEmailOtp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntryRecord" (
    "id" TEXT NOT NULL,
    "fullName" TEXT DEFAULT '',
    "rollNo" TEXT,
    "faculty" TEXT DEFAULT '',
    "course" TEXT,
    "semester" TEXT DEFAULT '',
    "vehicleNo" TEXT,
    "photoUrl" TEXT,
    "profileId" TEXT,
    "qrNonce" TEXT,
    "visitorName" TEXT,
    "visitorPurpose" TEXT,
    "visitorContact" TEXT,
    "visitorPhoto" TEXT,
    "visitorId" TEXT,
    "entryTime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exitTime" TIMESTAMP(3),
    "isTemporary" BOOLEAN NOT NULL DEFAULT false,
    "buildingId" TEXT,

    CONSTRAINT "EntryRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'GUARD',
    "isAuthorized" BOOLEAN NOT NULL DEFAULT false,
    "buildingId" TEXT,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Building" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Building_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisitorEntry" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "contact" TEXT,
    "photo" TEXT,
    "buildingId" TEXT,
    "entryTime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exitTime" TIMESTAMP(3),
    "isHackathon" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisitorEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "refreshTokenHash" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "resource" TEXT,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "rollNo" TEXT NOT NULL,
    "faculty" TEXT NOT NULL,
    "course" TEXT NOT NULL,
    "semester" TEXT NOT NULL,
    "vehicleNo" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppRelease" (
    "id" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppRelease_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Feedback" (
    "id" TEXT NOT NULL,
    "rollNo" TEXT,
    "name" TEXT,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IssueReport" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "contactEmail" TEXT,
    "platform" TEXT NOT NULL,
    "appVersion" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IssueReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemNotification" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'INFO',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SystemNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemSetting" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserVehicleProfile_rollNo_key" ON "UserVehicleProfile"("rollNo");

-- CreateIndex
CREATE UNIQUE INDEX "UserVehicleProfile_email_key" ON "UserVehicleProfile"("email");

-- CreateIndex
CREATE INDEX "UserVehicleProfile_rollNo_idx" ON "UserVehicleProfile"("rollNo");

-- CreateIndex
CREATE UNIQUE INDEX "StudentEmailOtp_email_key" ON "StudentEmailOtp"("email");

-- CreateIndex
CREATE INDEX "StudentEmailOtp_rollNo_idx" ON "StudentEmailOtp"("rollNo");

-- CreateIndex
CREATE INDEX "StudentEmailOtp_expiresAt_idx" ON "StudentEmailOtp"("expiresAt");

-- CreateIndex
CREATE INDEX "UserVehicleProfile_vehicleNo_idx" ON "UserVehicleProfile"("vehicleNo");

-- CreateIndex
CREATE INDEX "EntryRecord_profileId_idx" ON "EntryRecord"("profileId");

-- CreateIndex
CREATE UNIQUE INDEX "EntryRecord_qrNonce_key" ON "EntryRecord"("qrNonce");

-- CreateIndex
CREATE INDEX "EntryRecord_isTemporary_idx" ON "EntryRecord"("isTemporary");

-- CreateIndex
CREATE INDEX "EntryRecord_vehicleNo_idx" ON "EntryRecord"("vehicleNo");

-- CreateIndex
CREATE INDEX "EntryRecord_rollNo_idx" ON "EntryRecord"("rollNo");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Building_code_key" ON "Building"("code");

-- CreateIndex
CREATE INDEX "VisitorEntry_buildingId_idx" ON "VisitorEntry"("buildingId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE UNIQUE INDEX "Session_refreshTokenHash_key" ON "Session"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_token_idx" ON "Session"("token");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "ActivityLog_rollNo_idx" ON "ActivityLog"("rollNo");

-- CreateIndex
CREATE INDEX "ActivityLog_vehicleNo_idx" ON "ActivityLog"("vehicleNo");

-- CreateIndex
CREATE INDEX "ActivityLog_timestamp_idx" ON "ActivityLog"("timestamp");

-- CreateIndex
CREATE INDEX "AppRelease_platform_isActive_idx" ON "AppRelease"("platform", "isActive");

-- CreateIndex
CREATE INDEX "Feedback_rating_idx" ON "Feedback"("rating");

-- CreateIndex
CREATE INDEX "Feedback_createdAt_idx" ON "Feedback"("createdAt");

-- CreateIndex
CREATE INDEX "IssueReport_createdAt_idx" ON "IssueReport"("createdAt");

-- CreateIndex
CREATE INDEX "IssueReport_status_createdAt_idx" ON "IssueReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "SystemNotification_isActive_createdAt_idx" ON "SystemNotification"("isActive", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SystemSetting_key_key" ON "SystemSetting"("key");

-- AddForeignKey
ALTER TABLE "UserVehicleProfile" ADD CONSTRAINT "UserVehicleProfile_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntryRecord" ADD CONSTRAINT "EntryRecord_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserVehicleProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntryRecord" ADD CONSTRAINT "EntryRecord_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "VisitorEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntryRecord" ADD CONSTRAINT "EntryRecord_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitorEntry" ADD CONSTRAINT "VisitorEntry_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Apply once to an existing PostgreSQL database before deploying issue reports.
CREATE TABLE IF NOT EXISTS "IssueReport" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "contactEmail" TEXT,
    "platform" TEXT NOT NULL,
    "appVersion" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IssueReport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "IssueReport_createdAt_idx" ON "IssueReport"("createdAt");
CREATE INDEX IF NOT EXISTS "IssueReport_status_createdAt_idx" ON "IssueReport"("status", "createdAt");

-- Student Email OTP migration (idempotent for existing PostgreSQL databases)
ALTER TABLE "UserVehicleProfile"
  ADD COLUMN IF NOT EXISTS "email" TEXT,
  ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "UserVehicleProfile_email_key"
  ON "UserVehicleProfile" ("email");

CREATE TABLE IF NOT EXISTS "StudentEmailOtp" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "rollNo" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudentEmailOtp_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "StudentEmailOtp_email_key"
  ON "StudentEmailOtp" ("email");
CREATE INDEX IF NOT EXISTS "StudentEmailOtp_rollNo_idx"
  ON "StudentEmailOtp" ("rollNo");
CREATE INDEX IF NOT EXISTS "StudentEmailOtp_expiresAt_idx"
  ON "StudentEmailOtp" ("expiresAt");


-- Guard-Verified OTP Desk migration (idempotent for existing PostgreSQL databases)
CREATE TABLE IF NOT EXISTS "GuardOtpRequest" (
  "id" TEXT NOT NULL,
  "rollNo" TEXT NOT NULL,
  "purpose" TEXT NOT NULL,
  "email" TEXT,
  "studentName" TEXT NOT NULL,
  "vehicleNo" TEXT NOT NULL,
  "faculty" TEXT,
  "course" TEXT,
  "semester" TEXT,
  "selfiePhoto" TEXT,
  "idCardFront" TEXT,
  "profileId" TEXT,
  "codeHash" TEXT NOT NULL,
  "encryptedCode" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "approvedByUserId" TEXT,
  "approvedAt" TIMESTAMP(3),
  "verifiedAt" TIMESTAMP(3),
  "consumedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GuardOtpRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GuardOtpRequest_profileId_fkey"
    FOREIGN KEY ("profileId") REFERENCES "UserVehicleProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "GuardOtpRequest_approvedByUserId_fkey"
    FOREIGN KEY ("approvedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "GuardOtpRequest_rollNo_purpose_key"
  ON "GuardOtpRequest" ("rollNo", "purpose");
CREATE INDEX IF NOT EXISTS "GuardOtpRequest_status_expiresAt_idx"
  ON "GuardOtpRequest" ("status", "expiresAt");
CREATE INDEX IF NOT EXISTS "GuardOtpRequest_profileId_idx"
  ON "GuardOtpRequest" ("profileId");
