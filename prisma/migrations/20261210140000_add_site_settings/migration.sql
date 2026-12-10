-- CreateTable
CREATE TABLE "site_settings" (
    "id" TEXT NOT NULL,
    "examsTitle" TEXT NOT NULL DEFAULT 'All Quizzes',
    "examsSubtitle" TEXT NOT NULL DEFAULT '{count} available to prepare for your licensing and certification exams',
    "examsLandingHtml" TEXT,
    "examsMetaTitle" TEXT,
    "examsMetaDescription" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("id")
);
