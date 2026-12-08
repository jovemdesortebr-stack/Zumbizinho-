import type { User } from 'firebase/auth';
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
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  EducationLevel,
  SchoolworkData,
  SummaryData,
  UserProfile,
} from '../types';

function clampStr(val: string | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

function generateId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `${prefix}_${Date.now()}_${rand}`;
}

function toTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'object' && value !== null && 'toMillis' in value) {
    const fn = (value as { toMillis: () => number }).toMillis;
    if (typeof fn === 'function') return fn.call(value);
  }
  if (value instanceof Date) return value.getTime();
  return 0;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const newProfile: UserProfile = {
      uid: user.uid,
      displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Estudante', 120),
      email: clampStr(user.email || 'estudante@resumia.app', 200),
      plan: 'free',
      subscriptionStatus: 'inactive',
      educationLevel: 'medio',
      summariesCount: 0,
      worksCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, newProfile);
    const createdSnap = await getDoc(ref);
    return (createdSnap.exists() ? createdSnap.data() : newProfile) as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfilePreferences(
  uid: string,
  displayName: string,
  educationLevel: EducationLevel
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    await updateDoc(ref, {
      displayName: clampStr(displayName, 120) || 'Estudante',
      educationLevel,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createSummaryRecord(
  uid: string,
  currentCount: number,
  input: Omit<SummaryData, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<SummaryData> {
  const id = generateId('sum');
  const path = `users/${uid}/summaries/${id}`;
  try {
    const payload: SummaryData = {
      id,
      ownerId: uid,
      title: clampStr(input.title, 300) || 'Resumo de Estudos',
      introduction: clampStr(input.introduction, 12000),
      keyPoints: (input.keyPoints || []).slice(0, 25).map((p) => clampStr(p, 1000)).filter(Boolean),
      development: clampStr(input.development, 40000),
      conclusion: clampStr(input.conclusion, 12000),
      keywords: (input.keywords || []).slice(0, 15).map((k) => clampStr(k, 100)).filter(Boolean),
      sourceType: input.sourceType,
      sourceSnippet: clampStr(input.sourceSnippet, 1000),
      sizeOption: input.sizeOption,
      toneOption: input.toneOption,
      levelOption: input.levelOption,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'users', uid, 'summaries', id), payload);
    await updateDoc(doc(db, 'users', uid), {
      summariesCount: currentCount + 1,
      updatedAt: serverTimestamp(),
    });

    return { ...payload, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSummaryRecord(
  uid: string,
  summaryId: string,
  updates: Pick<SummaryData, 'title' | 'introduction' | 'keyPoints' | 'development' | 'conclusion' | 'keywords'>
): Promise<void> {
  const path = `users/${uid}/summaries/${summaryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'summaries', summaryId), {
      title: clampStr(updates.title, 300) || 'Resumo de Estudos',
      introduction: clampStr(updates.introduction, 12000),
      keyPoints: (updates.keyPoints || []).slice(0, 25).map((p) => clampStr(p, 1000)).filter(Boolean),
      development: clampStr(updates.development, 40000),
      conclusion: clampStr(updates.conclusion, 12000),
      keywords: (updates.keywords || []).slice(0, 15).map((k) => clampStr(k, 100)).filter(Boolean),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSummaryRecord(uid: string, summaryId: string): Promise<void> {
  const path = `users/${uid}/summaries/${summaryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'summaries', summaryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listSummaries(uid: string, maxItems = 50): Promise<SummaryData[]> {
  const path = `users/${uid}/summaries`;
  try {
    const q = query(
      collection(db, 'users', uid, 'summaries'),
      where('ownerId', '==', uid),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as SummaryData);
    return items.sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSchoolworkRecord(
  uid: string,
  currentCount: number,
  input: Omit<SchoolworkData, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<SchoolworkData> {
  const id = generateId('work');
  const path = `users/${uid}/schoolworks/${id}`;
  try {
    const payload: SchoolworkData = {
      id,
      ownerId: uid,
      title: clampStr(input.title, 300) || 'Trabalho Escolar',
      studentName: clampStr(input.studentName, 160),
      institutionName: clampStr(input.institutionName, 200),
      teacherName: clampStr(input.teacherName, 160),
      subject: clampStr(input.subject, 160),
      topic: clampStr(input.topic, 300),
      city: clampStr(input.city, 120),
      year: clampStr(input.year, 16) || String(new Date().getFullYear()),
      levelOption: input.levelOption,
      abntFormatted: Boolean(input.abntFormatted),
      fontFamily: input.fontFamily === 'Times New Roman' ? 'Times New Roman' : 'Arial',
      introduction: clampStr(input.introduction, 15000),
      sections: (input.sections || []).slice(0, 20).map((s) => ({
        heading: clampStr(s.heading, 300) || 'Tópico',
        content: clampStr(s.content, 20000),
      })),
      keyConcepts: (input.keyConcepts || []).slice(0, 25).map((c) => ({
        term: clampStr(c.term, 200),
        explanation: clampStr(c.explanation, 2000),
      })).filter((c) => c.term),
      conclusion: clampStr(input.conclusion, 15000),
      references: (input.references || []).slice(0, 25).map((r) => clampStr(r, 600)).filter(Boolean),
      ...(input.sourceSummaryId ? { sourceSummaryId: clampStr(input.sourceSummaryId, 128) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'users', uid, 'schoolworks', id), payload);
    await updateDoc(doc(db, 'users', uid), {
      worksCount: currentCount + 1,
      updatedAt: serverTimestamp(),
    });

    return { ...payload, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSchoolworkRecord(
  uid: string,
  workId: string,
  updates: Omit<SchoolworkData, 'id' | 'ownerId' | 'sourceSummaryId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}/schoolworks/${workId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'schoolworks', workId), {
      title: clampStr(updates.title, 300) || 'Trabalho Escolar',
      studentName: clampStr(updates.studentName, 160),
      institutionName: clampStr(updates.institutionName, 200),
      teacherName: clampStr(updates.teacherName, 160),
      subject: clampStr(updates.subject, 160),
      topic: clampStr(updates.topic, 300),
      city: clampStr(updates.city, 120),
      year: clampStr(updates.year, 16) || String(new Date().getFullYear()),
      levelOption: updates.levelOption,
      abntFormatted: Boolean(updates.abntFormatted),
      fontFamily: updates.fontFamily === 'Times New Roman' ? 'Times New Roman' : 'Arial',
      introduction: clampStr(updates.introduction, 15000),
      sections: (updates.sections || []).slice(0, 20).map((s) => ({
        heading: clampStr(s.heading, 300) || 'Tópico',
        content: clampStr(s.content, 20000),
      })),
      keyConcepts: (updates.keyConcepts || []).slice(0, 25).map((c) => ({
        term: clampStr(c.term, 200),
        explanation: clampStr(c.explanation, 2000),
      })).filter((c) => c.term),
      conclusion: clampStr(updates.conclusion, 15000),
      references: (updates.references || []).slice(0, 25).map((r) => clampStr(r, 600)).filter(Boolean),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSchoolworkRecord(uid: string, workId: string): Promise<void> {
  const path = `users/${uid}/schoolworks/${workId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'schoolworks', workId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listSchoolworks(uid: string, maxItems = 50): Promise<SchoolworkData[]> {
  const path = `users/${uid}/schoolworks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'schoolworks'),
      where('ownerId', '==', uid),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as SchoolworkData);
    return items.sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
