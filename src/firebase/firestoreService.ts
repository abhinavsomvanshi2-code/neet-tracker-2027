import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './config';
import {
  Chapter,
  DailyTask,
  MockTest,
  PdfUploadRecord,
  UserProfile,
} from '../types/neet';

function cleanStr(val: string | undefined | null, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function cleanStrList(arr: string[] | undefined, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((s) => String(s || '').trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function clampInt(val: number | undefined | null, min: number, max: number): number {
  const n = Math.round(Number(val ?? 0));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

// Strip undefined keys before sending to Firestore
function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const path = `users/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'users', userId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      userId: data.userId,
      name: data.name,
      email: data.email,
      examYear: data.examYear,
      examDate: data.examDate,
      dailyStudyHours: data.dailyStudyHours,
      dailyStudyTime: data.dailyStudyTime,
      prepLevel: data.prepLevel,
      physicsStatus: data.physicsStatus,
      chemistryStatus: data.chemistryStatus,
      biologyStatus: data.biologyStatus,
      targetScore: data.targetScore,
      weeklyTestDay: data.weeklyTestDay,
      revisionIntervals: Array.isArray(data.revisionIntervals) ? data.revisionIntervals : [0, 1, 7, 14, 30],
      phaseShares: Array.isArray(data.phaseShares) ? data.phaseShares : [45, 25, 20, 10],
      onboardingCompleted: Boolean(data.onboardingCompleted),
      theme: data.theme === 'dark' ? 'dark' : 'light',
      remindersEnabled: Boolean(data.remindersEnabled),
      reminderTime: data.reminderTime,
      lastMotivation: data.lastMotivation,
      lastMotivationDate: data.lastMotivationDate,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createUserProfile(profile: UserProfile): Promise<void> {
  const path = `users/${profile.userId}`;
  try {
    const payload = stripUndefined({
      userId: profile.userId,
      name: cleanStr(profile.name, 100) || 'Student',
      email: profile.email ? cleanStr(profile.email, 200) : undefined,
      examYear: clampInt(profile.examYear, 2025, 2035),
      examDate: profile.examDate,
      dailyStudyHours: Math.max(1, Math.min(18, Number(profile.dailyStudyHours) || 6)),
      dailyStudyTime: cleanStr(profile.dailyStudyTime, 80) || '06:00 - 22:00',
      prepLevel: profile.prepLevel,
      physicsStatus: profile.physicsStatus,
      chemistryStatus: profile.chemistryStatus,
      biologyStatus: profile.biologyStatus,
      targetScore: clampInt(profile.targetScore, 100, 720),
      weeklyTestDay: profile.weeklyTestDay,
      revisionIntervals: (profile.revisionIntervals || [0, 1, 7, 14, 30])
        .slice(0, 8)
        .map((n) => clampInt(n, 0, 180)),
      phaseShares: (profile.phaseShares || [45, 25, 20, 10])
        .slice(0, 4)
        .map((n) => clampInt(n, 1, 100)),
      onboardingCompleted: Boolean(profile.onboardingCompleted),
      theme: profile.theme === 'dark' ? 'dark' : 'light',
      remindersEnabled: Boolean(profile.remindersEnabled),
      reminderTime: profile.reminderTime ? cleanStr(profile.reminderTime, 10) : undefined,
      lastMotivation: profile.lastMotivation ? cleanStr(profile.lastMotivation, 400) : undefined,
      lastMotivationDate: profile.lastMotivationDate ? cleanStr(profile.lastMotivationDate, 10) : undefined,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', profile.userId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  userId: string,
  updates: Partial<Omit<UserProfile, 'userId'>>
): Promise<void> {
  const path = `users/${userId}`;
  try {
    const cleanUpdates: Record<string, unknown> = {};
    if (updates.name !== undefined) cleanUpdates.name = cleanStr(updates.name, 100) || 'Student';
    if (updates.email !== undefined) cleanUpdates.email = cleanStr(updates.email, 200);
    if (updates.examYear !== undefined) cleanUpdates.examYear = clampInt(updates.examYear, 2025, 2035);
    if (updates.examDate !== undefined) cleanUpdates.examDate = updates.examDate;
    if (updates.dailyStudyHours !== undefined) {
      cleanUpdates.dailyStudyHours = Math.max(1, Math.min(18, Number(updates.dailyStudyHours) || 6));
    }
    if (updates.dailyStudyTime !== undefined) cleanUpdates.dailyStudyTime = cleanStr(updates.dailyStudyTime, 80);
    if (updates.prepLevel !== undefined) cleanUpdates.prepLevel = updates.prepLevel;
    if (updates.physicsStatus !== undefined) cleanUpdates.physicsStatus = updates.physicsStatus;
    if (updates.chemistryStatus !== undefined) cleanUpdates.chemistryStatus = updates.chemistryStatus;
    if (updates.biologyStatus !== undefined) cleanUpdates.biologyStatus = updates.biologyStatus;
    if (updates.targetScore !== undefined) cleanUpdates.targetScore = clampInt(updates.targetScore, 100, 720);
    if (updates.weeklyTestDay !== undefined) cleanUpdates.weeklyTestDay = updates.weeklyTestDay;
    if (updates.revisionIntervals !== undefined) {
      cleanUpdates.revisionIntervals = updates.revisionIntervals.slice(0, 8).map((n) => clampInt(n, 0, 180));
    }
    if (updates.phaseShares !== undefined) {
      cleanUpdates.phaseShares = updates.phaseShares.slice(0, 4).map((n) => clampInt(n, 1, 100));
    }
    if (updates.onboardingCompleted !== undefined) {
      cleanUpdates.onboardingCompleted = Boolean(updates.onboardingCompleted);
    }
    if (updates.theme !== undefined) cleanUpdates.theme = updates.theme === 'dark' ? 'dark' : 'light';
    if (updates.remindersEnabled !== undefined) cleanUpdates.remindersEnabled = Boolean(updates.remindersEnabled);
    if (updates.reminderTime !== undefined) cleanUpdates.reminderTime = cleanStr(updates.reminderTime, 10);
    if (updates.lastMotivation !== undefined) cleanUpdates.lastMotivation = cleanStr(updates.lastMotivation, 400);
    if (updates.lastMotivationDate !== undefined) {
      cleanUpdates.lastMotivationDate = cleanStr(updates.lastMotivationDate, 10);
    }
    cleanUpdates.updatedAt = serverTimestamp();
    await updateDoc(doc(db, 'users', userId), cleanUpdates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// Chapters
export async function fetchChapters(userId: string): Promise<Chapter[]> {
  const path = `users/${userId}/chapters`;
  try {
    const q = query(collection(db, 'users', userId, 'chapters'), where('userId', '==', userId), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Chapter, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addChapterDoc(userId: string, chapter: Omit<Chapter, 'id' | 'userId'>): Promise<Chapter> {
  const colRef = collection(db, 'users', userId, 'chapters');
  const newRef = doc(colRef);
  const path = `users/${userId}/chapters/${newRef.id}`;
  try {
    const payload = stripUndefined({
      userId,
      subject: chapter.subject,
      subBranch: chapter.subBranch,
      name: cleanStr(chapter.name, 180) || 'Untitled Chapter',
      sourceType: chapter.sourceType,
      sourceFileName: chapter.sourceFileName ? cleanStr(chapter.sourceFileName, 200) : undefined,
      sourceVersion: clampInt(chapter.sourceVersion, 1, 100),
      topics: cleanStrList(chapter.topics, 40, 200),
      lectureCount: clampInt(chapter.lectureCount, 0, 100),
      lectureDurationMin: clampInt(chapter.lectureDurationMin, 0, 600),
      lecturesCompleted: clampInt(chapter.lecturesCompleted, 0, 100),
      recommendedDate: chapter.recommendedDate ? cleanStr(chapter.recommendedDate, 20) : undefined,
      targetDate: chapter.targetDate ? cleanStr(chapter.targetDate, 20) : undefined,
      difficulty: chapter.difficulty,
      weightage: chapter.weightage,
      missingFields: cleanStrList(chapter.missingFields, 10, 120),
      notes: cleanStr(chapter.notes, 1000),
      dppTarget: clampInt(chapter.dppTarget, 0, 50),
      dppDone: clampInt(chapter.dppDone, 0, 50),
      pyqTarget: clampInt(chapter.pyqTarget, 0, 500),
      pyqDone: clampInt(chapter.pyqDone, 0, 500),
      mcqTarget: clampInt(chapter.mcqTarget, 0, 1000),
      mcqDone: clampInt(chapter.mcqDone, 0, 1000),
      checklist: chapter.checklist || {},
      isComplete: Boolean(chapter.isComplete),
      completedAt: chapter.completedAt ? cleanStr(chapter.completedAt, 40) : undefined,
      nextRevisionDate: chapter.nextRevisionDate ? cleanStr(chapter.nextRevisionDate, 10) : undefined,
      revisionStage: clampInt(chapter.revisionStage, 0, 10),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(newRef, payload);
    return {
      ...chapter,
      id: newRef.id,
      userId,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateChapterDoc(
  userId: string,
  chapterId: string,
  updates: Partial<Omit<Chapter, 'id' | 'userId'>>
): Promise<void> {
  const path = `users/${userId}/chapters/${chapterId}`;
  try {
    const clean: Record<string, unknown> = {};
    if (updates.subject !== undefined) clean.subject = updates.subject;
    if (updates.subBranch !== undefined) clean.subBranch = updates.subBranch;
    if (updates.name !== undefined) clean.name = cleanStr(updates.name, 180) || 'Untitled Chapter';
    if (updates.sourceType !== undefined) clean.sourceType = updates.sourceType;
    if (updates.sourceFileName !== undefined) clean.sourceFileName = cleanStr(updates.sourceFileName, 200);
    if (updates.sourceVersion !== undefined) clean.sourceVersion = clampInt(updates.sourceVersion, 1, 100);
    if (updates.topics !== undefined) clean.topics = cleanStrList(updates.topics, 40, 200);
    if (updates.lectureCount !== undefined) clean.lectureCount = clampInt(updates.lectureCount, 0, 100);
    if (updates.lectureDurationMin !== undefined) clean.lectureDurationMin = clampInt(updates.lectureDurationMin, 0, 600);
    if (updates.lecturesCompleted !== undefined) clean.lecturesCompleted = clampInt(updates.lecturesCompleted, 0, 100);
    if (updates.recommendedDate !== undefined) clean.recommendedDate = cleanStr(updates.recommendedDate, 20);
    if (updates.targetDate !== undefined) clean.targetDate = cleanStr(updates.targetDate, 20);
    if (updates.difficulty !== undefined) clean.difficulty = updates.difficulty;
    if (updates.weightage !== undefined) clean.weightage = updates.weightage;
    if (updates.missingFields !== undefined) clean.missingFields = cleanStrList(updates.missingFields, 10, 120);
    if (updates.notes !== undefined) clean.notes = cleanStr(updates.notes, 1000);
    if (updates.dppTarget !== undefined) clean.dppTarget = clampInt(updates.dppTarget, 0, 50);
    if (updates.dppDone !== undefined) clean.dppDone = clampInt(updates.dppDone, 0, 50);
    if (updates.pyqTarget !== undefined) clean.pyqTarget = clampInt(updates.pyqTarget, 0, 500);
    if (updates.pyqDone !== undefined) clean.pyqDone = clampInt(updates.pyqDone, 0, 500);
    if (updates.mcqTarget !== undefined) clean.mcqTarget = clampInt(updates.mcqTarget, 0, 1000);
    if (updates.mcqDone !== undefined) clean.mcqDone = clampInt(updates.mcqDone, 0, 1000);
    if (updates.checklist !== undefined) clean.checklist = updates.checklist;
    if (updates.isComplete !== undefined) clean.isComplete = Boolean(updates.isComplete);
    if (updates.completedAt !== undefined) clean.completedAt = cleanStr(updates.completedAt, 40);
    if (updates.nextRevisionDate !== undefined) clean.nextRevisionDate = cleanStr(updates.nextRevisionDate, 10);
    if (updates.revisionStage !== undefined) clean.revisionStage = clampInt(updates.revisionStage, 0, 10);
    clean.updatedAt = serverTimestamp();
    await updateDoc(doc(db, 'users', userId, 'chapters', chapterId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteChapterDoc(userId: string, chapterId: string): Promise<void> {
  const path = `users/${userId}/chapters/${chapterId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'chapters', chapterId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Daily Tasks
export async function fetchTasks(userId: string): Promise<DailyTask[]> {
  const path = `users/${userId}/tasks`;
  try {
    const q = query(collection(db, 'users', userId, 'tasks'), where('userId', '==', userId), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<DailyTask, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addTaskDoc(userId: string, task: Omit<DailyTask, 'id' | 'userId'>): Promise<DailyTask> {
  const newRef = doc(collection(db, 'users', userId, 'tasks'));
  const path = `users/${userId}/tasks/${newRef.id}`;
  try {
    const payload = stripUndefined({
      userId,
      date: task.date,
      subject: task.subject,
      subBranch: task.subBranch,
      chapterId: task.chapterId ? cleanStr(task.chapterId, 128) : undefined,
      chapterName: cleanStr(task.chapterName, 180),
      title: cleanStr(task.title, 220) || 'Study Task',
      description: cleanStr(task.description, 600),
      taskType: task.taskType,
      estimatedMinutes: clampInt(task.estimatedMinutes, 5, 600),
      priority: task.priority,
      status: task.status,
      revisionIntervalDay:
        task.revisionIntervalDay !== undefined ? clampInt(task.revisionIntervalDay, 0, 180) : undefined,
      completedAt: task.completedAt ? cleanStr(task.completedAt, 40) : undefined,
      originalDate: task.originalDate ? cleanStr(task.originalDate, 10) : undefined,
      order: clampInt(task.order, 0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(newRef, payload);
    return {
      ...task,
      id: newRef.id,
      userId,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function batchAddTasks(
  userId: string,
  tasks: Omit<DailyTask, 'id' | 'userId'>[]
): Promise<DailyTask[]> {
  const path = `users/${userId}/tasks`;
  try {
    const created: DailyTask[] = [];
    // Firestore batch cap is 500; chunk by 200
    for (let i = 0; i < tasks.length; i += 200) {
      const chunk = tasks.slice(i, i + 200);
      const batch = writeBatch(db);
      for (const task of chunk) {
        const newRef = doc(collection(db, 'users', userId, 'tasks'));
        const payload = stripUndefined({
          userId,
          date: task.date,
          subject: task.subject,
          subBranch: task.subBranch,
          chapterId: task.chapterId ? cleanStr(task.chapterId, 128) : undefined,
          chapterName: cleanStr(task.chapterName, 180),
          title: cleanStr(task.title, 220) || 'Study Task',
          description: cleanStr(task.description, 600),
          taskType: task.taskType,
          estimatedMinutes: clampInt(task.estimatedMinutes, 5, 600),
          priority: task.priority,
          status: task.status,
          revisionIntervalDay:
            task.revisionIntervalDay !== undefined ? clampInt(task.revisionIntervalDay, 0, 180) : undefined,
          completedAt: task.completedAt ? cleanStr(task.completedAt, 40) : undefined,
          originalDate: task.originalDate ? cleanStr(task.originalDate, 10) : undefined,
          order: clampInt(task.order, 0, 500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(newRef, payload);
        created.push({ ...task, id: newRef.id, userId });
      }
      await batch.commit();
    }
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateTaskDoc(
  userId: string,
  taskId: string,
  updates: Partial<Omit<DailyTask, 'id' | 'userId'>>
): Promise<void> {
  const path = `users/${userId}/tasks/${taskId}`;
  try {
    const clean: Record<string, unknown> = {};
    if (updates.date !== undefined) clean.date = updates.date;
    if (updates.subject !== undefined) clean.subject = updates.subject;
    if (updates.subBranch !== undefined) clean.subBranch = updates.subBranch;
    if (updates.chapterId !== undefined) clean.chapterId = cleanStr(updates.chapterId, 128);
    if (updates.chapterName !== undefined) clean.chapterName = cleanStr(updates.chapterName, 180);
    if (updates.title !== undefined) clean.title = cleanStr(updates.title, 220) || 'Study Task';
    if (updates.description !== undefined) clean.description = cleanStr(updates.description, 600);
    if (updates.taskType !== undefined) clean.taskType = updates.taskType;
    if (updates.estimatedMinutes !== undefined) {
      clean.estimatedMinutes = clampInt(updates.estimatedMinutes, 5, 600);
    }
    if (updates.priority !== undefined) clean.priority = updates.priority;
    if (updates.status !== undefined) clean.status = updates.status;
    if (updates.revisionIntervalDay !== undefined) {
      clean.revisionIntervalDay = clampInt(updates.revisionIntervalDay, 0, 180);
    }
    if (updates.completedAt !== undefined) clean.completedAt = cleanStr(updates.completedAt, 40);
    if (updates.originalDate !== undefined) clean.originalDate = cleanStr(updates.originalDate, 10);
    if (updates.order !== undefined) clean.order = clampInt(updates.order, 0, 500);
    clean.updatedAt = serverTimestamp();
    await updateDoc(doc(db, 'users', userId, 'tasks', taskId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTaskDoc(userId: string, taskId: string): Promise<void> {
  const path = `users/${userId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'tasks', taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function batchDeleteTasks(userId: string, taskIds: string[]): Promise<void> {
  const path = `users/${userId}/tasks`;
  try {
    for (let i = 0; i < taskIds.length; i += 200) {
      const chunk = taskIds.slice(i, i + 200);
      const batch = writeBatch(db);
      for (const id of chunk) {
        batch.delete(doc(db, 'users', userId, 'tasks', id));
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function batchMarkBacklog(
  userId: string,
  tasksToMark: { id: string; date: string }[]
): Promise<void> {
  const path = `users/${userId}/tasks`;
  try {
    const batch = writeBatch(db);
    for (const t of tasksToMark.slice(0, 200)) {
      batch.update(doc(db, 'users', userId, 'tasks', t.id), {
        status: 'backlog',
        originalDate: t.date,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// Mock Tests
export async function fetchMockTests(userId: string): Promise<MockTest[]> {
  const path = `users/${userId}/mockTests`;
  try {
    const q = query(collection(db, 'users', userId, 'mockTests'), where('userId', '==', userId), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MockTest, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addMockTestDoc(userId: string, test: Omit<MockTest, 'id' | 'userId'>): Promise<MockTest> {
  const newRef = doc(collection(db, 'users', userId, 'mockTests'));
  const path = `users/${userId}/mockTests/${newRef.id}`;
  try {
    await setDoc(newRef, {
      userId,
      name: cleanStr(test.name, 160) || 'Mock Test',
      date: test.date,
      testType: test.testType,
      physicsCorrect: clampInt(test.physicsCorrect, 0, 200),
      physicsIncorrect: clampInt(test.physicsIncorrect, 0, 200),
      physicsUnattempted: clampInt(test.physicsUnattempted, 0, 200),
      chemistryCorrect: clampInt(test.chemistryCorrect, 0, 200),
      chemistryIncorrect: clampInt(test.chemistryIncorrect, 0, 200),
      chemistryUnattempted: clampInt(test.chemistryUnattempted, 0, 200),
      biologyCorrect: clampInt(test.biologyCorrect, 0, 200),
      biologyIncorrect: clampInt(test.biologyIncorrect, 0, 200),
      biologyUnattempted: clampInt(test.biologyUnattempted, 0, 200),
      physicsMarks: clampInt(test.physicsMarks, -200, 800),
      chemistryMarks: clampInt(test.chemistryMarks, -200, 800),
      biologyMarks: clampInt(test.biologyMarks, -200, 800),
      totalMarks: clampInt(test.totalMarks, -600, 1200),
      totalQuestions: clampInt(test.totalQuestions, 0, 600),
      accuracy: Math.max(0, Math.min(100, Number(test.accuracy) || 0)),
      weakChapters: cleanStrList(test.weakChapters, 20, 120),
      notes: cleanStr(test.notes, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...test, id: newRef.id, userId };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteMockTestDoc(userId: string, testId: string): Promise<void> {
  const path = `users/${userId}/mockTests/${testId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'mockTests', testId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// PDF Upload Records
export async function fetchPdfUploads(userId: string): Promise<PdfUploadRecord[]> {
  const path = `users/${userId}/pdfUploads`;
  try {
    const q = query(collection(db, 'users', userId, 'pdfUploads'), where('userId', '==', userId), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PdfUploadRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addPdfUploadDoc(
  userId: string,
  record: Omit<PdfUploadRecord, 'id' | 'userId'>
): Promise<PdfUploadRecord> {
  const newRef = doc(collection(db, 'users', userId, 'pdfUploads'));
  const path = `users/${userId}/pdfUploads/${newRef.id}`;
  try {
    await setDoc(newRef, {
      userId,
      subject: record.subject,
      fileName: cleanStr(record.fileName, 200) || 'study-plan.pdf',
      version: clampInt(record.version, 1, 100),
      uploadedAt: cleanStr(record.uploadedAt, 40),
      chaptersExtracted: clampInt(record.chaptersExtracted, 0, 200),
      summary: cleanStr(record.summary, 600),
      missingInfoNotes: cleanStrList(record.missingInfoNotes, 15, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...record, id: newRef.id, userId };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
