// const express = require('express');
// const admin = require('firebase-admin');
// const cors = require('cors');
// const multer = require('multer');
// require('dotenv').config();

// const app = express();
// app.use(cors({ origin: true }));
// app.use(express.json({ limit: '2mb' }));

// if (!process.env.FIREBASE_KEY) {
//   process.exit(1);
// }

// let serviceAccount;
// try {
//   serviceAccount = JSON.parse(process.env.FIREBASE_KEY);
//   serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
// } catch {
//   process.exit(1);
// }

// const STORAGE_BUCKET = process.env.REACT_APP_FIREBASE_STORAGE_BUCKET;

// admin.initializeApp({
//   credential: admin.credential.cert(serviceAccount),
//   storageBucket: STORAGE_BUCKET
// });

// const db = admin.firestore();
// const auth = admin.auth();
// const bucket = admin.storage().bucket();

// const SUPERADMIN_EMAIL = 'moorthyn007@gmail.com';
// const SUPERADMIN_PASSWORD = '23102001';

// async function ensureSuperAdmin() {
//   try {
//     let userRecord;
//     try {
//       userRecord = await auth.getUserByEmail(SUPERADMIN_EMAIL);
//       console.log('Superadmin already exists');
//     } catch (err) {
//       if (err.code !== 'auth/user-not-found') throw err;
//       userRecord = await auth.createUser({
//         email: SUPERADMIN_EMAIL,
//         password: SUPERADMIN_PASSWORD,
//       });
//       console.log('Superadmin created');
//     }

//     const user = await auth.getUser(userRecord.uid);
//     if (!user.customClaims || user.customClaims.superadmin !== true) {
//       await auth.setCustomUserClaims(userRecord.uid, { superadmin: true });
//     }

//     const docRef = db.collection('users').doc('SUPERADMIN');
//     const snap = await docRef.get();

//     if (!snap.exists) {
//       await docRef.set({
//         uid: 'SUPERADMIN',
//         auth_uid: userRecord.uid,
//         email: SUPERADMIN_EMAIL,
//         name: 'Super Admin',
//         role: 'superadmin',
//         created_at: new Date(),
//       });
//     }
//   } catch {}
// }

// ensureSuperAdmin();

// async function verifySuperAdmin(idToken) {
//   if (!idToken) throw { code: 401, message: 'Missing idToken' };
//   const decoded = await auth.verifyIdToken(idToken);
//   if (decoded.superadmin === true) return decoded;
//   throw { code: 403, message: 'Superadmin access only' };
// }

// async function verifyAdmin(idToken) {
//   if (!idToken) throw { code: 401, message: 'Missing idToken' };
//   const decoded = await auth.verifyIdToken(idToken);
//   if (decoded.admin === true || decoded.superadmin === true) return decoded;
//   throw { code: 403, message: 'Admin access required' };
// }

// // Multer setup for logo uploads
// const upload = multer({
//   storage: multer.memoryStorage(),
//   limits: { fileSize: 10 * 1024 * 1024 },
//   fileFilter: (req, file, cb) => {
//     if (file.mimetype.startsWith('image/')) {
//       cb(null, true);
//     } else {
//       cb(new Error('Only image files are allowed'), false);
//     }
//   }
// });

// function uploadSingle(fieldName) {
//   return (req, res, next) => {
//     upload.single(fieldName)(req, res, (err) => {
//       if (err instanceof multer.MulterError) {
//         return res.status(400).json({ error: `Upload error: ${err.message}` });
//       } else if (err) {
//         return res.status(400).json({ error: err.message });
//       }
//       next();
//     });
//   };
// }

// app.post('/create-school', uploadSingle('logo'), async (req, res) => {
//   const { idToken, schoolCode, schoolName, email, password } = req.body || {};
//   const logoFile = req.file;

//   if (!idToken || !schoolCode || !schoolName || !email || !password) {
//     return res.status(400).json({ error: 'Missing required fields' });
//   }

//   try {
//     const decoded = await verifySuperAdmin(idToken);

//     try {
//       await auth.getUserByEmail(email);
//       return res.status(409).json({ error: 'Email already in use' });
//     } catch (err) {
//       if (err.code !== 'auth/user-not-found') throw err;
//     }

//     const createdAuthUser = await auth.createUser({ email, password });
//     const adminUid = createdAuthUser.uid;

//     await auth.setCustomUserClaims(adminUid, {
//       admin: true,
//       school: schoolCode
//     });

//     let logoUrl = null;

//     if (logoFile) {
//       const extension = (logoFile.originalname.split('.').pop() || 'png').toLowerCase();
//       const fileName = `school-logos/${schoolCode}-${Date.now()}.${extension}`;
//       const fileRef = bucket.file(fileName);

//       await fileRef.save(logoFile.buffer, {
//         metadata: { contentType: logoFile.mimetype }
//       });

//       await fileRef.makePublic();
//       logoUrl = `https://storage.googleapis.com/${bucket.name}/${fileName}`;
//     }

//     // Save school
//     await db.collection('schools').doc(schoolCode).set({
//       name: schoolName.trim(),
//       schoolCode,
//       adminEmail: email.trim(),
//       adminUid,
//       logoUrl,
//       createdAt: new Date(),
//     });

//     // ✅ FIX: Use adminUid as document ID
//     await db.collection('users').doc(adminUid).set({
//       uid: adminUid,
//       auth_uid: adminUid,
//       email: email.trim(),
//       name: schoolName.trim(),
//       role: 'admin',
//       schoolId: schoolCode,
//       created_at: new Date(),
//     });

//     return res.json({
//       success: true,
//       message: 'School and admin created successfully',
//       schoolCode,
//       adminUid,
//       logoUrl,
//     });

//   } catch (err) {
//     return res.status(err.code || 500).json({
//       error: err.message || 'Server error'
//     });
//   }
// });

// app.post('/update-school', uploadSingle('logo'), async (req, res) => {
//   const { idToken, schoolCode, schoolName, email, password } = req.body || {};
//   const logoFile = req.file;

//   if (!idToken || !schoolCode || !schoolName || !email) {
//     return res.status(400).json({ error: 'Missing required fields' });
//   }

//   try {
//     await verifySuperAdmin(idToken);

//     const schoolRef = db.collection('schools').doc(schoolCode);
//     const schoolSnap = await schoolRef.get();

//     if (!schoolSnap.exists) {
//       return res.status(404).json({ error: 'School not found' });
//     }

//     const schoolData = schoolSnap.data();
//     const adminUid = schoolData.adminUid;

//     if (!adminUid) {
//       return res.status(500).json({ error: 'Admin UID missing in school document' });
//     }

//     // Update Firebase Auth
//     const authUpdates = { email: email.trim() };
//     if (password && password.trim() !== '') {
//       authUpdates.password = password.trim();
//     }

//     await auth.updateUser(adminUid, authUpdates);

//     const updateFields = {
//       name: schoolName.trim(),
//       adminEmail: email.trim(),
//       updatedAt: admin.firestore.FieldValue.serverTimestamp()
//     };

//     if (logoFile) {
//       const extension = (logoFile.originalname.split('.').pop() || 'png').toLowerCase();
//       const fileName = `school-logos/${schoolCode}-${Date.now()}.${extension}`;
//       const fileRef = bucket.file(fileName);

//       await fileRef.save(logoFile.buffer, {
//         metadata: { contentType: logoFile.mimetype }
//       });

//       await fileRef.makePublic();
//       updateFields.logoUrl = `https://storage.googleapis.com/${bucket.name}/${fileName}`;
//     }

//     // Update school document
//     await schoolRef.update(updateFields);

//     // ✅ FIX: Update user document using adminUid
//     await db.collection('users').doc(adminUid).set({
//       name: schoolName.trim(),
//       email: email.trim(),
//       updated_at: admin.firestore.FieldValue.serverTimestamp()
//     }, { merge: true });

//     return res.json({
//       success: true,
//       message: 'School updated successfully'
//     });

//   } catch (err) {
//     console.error('update-school error:', {
//       schoolCode,
//       errCode: err.code,
//       message: err.message,
//       stack: err.stack ? err.stack.substring(0, 500) : null
//     });

//     return res.status(500).json({
//       error: err.message || 'Update failed'
//     });
//   }
// });

// app.post('/delete-school', async (req, res) => {
//   const { idToken, schoolCode, schoolName } = req.body || {};

//   if (!idToken || !schoolCode || !schoolName) {
//     return res.status(400).json({ error: 'Missing required fields' });
//   }

//   try {
//     await verifySuperAdmin(idToken);

//     const schoolRef = db.collection('schools').doc(schoolCode);
//     const schoolSnap = await schoolRef.get();

//     if (!schoolSnap.exists) {
//       return res.status(404).json({ error: 'School not found' });
//     }

//     const schoolData = schoolSnap.data();
//     const adminUid = schoolData.adminUid;

//     if (adminUid) {
//       try {
//         await auth.deleteUser(adminUid);
//       } catch (err) {
//         console.warn('Firebase Auth user deletion failed:', err.message);
//       }
//     }

//     await schoolRef.delete();

//     if (adminUid) {
//       try {
//         await db.collection('users').doc(adminUid).delete();
//       } catch (err) {
//         console.warn('Global users document deletion failed:', err.message);
//       }
//     }

//     await db.collection('users').doc(schoolName).delete()
//       .catch(err => {
//         console.warn('Legacy users doc by name deletion attempt failed (can be ignored):', err.message);
//       });

//     return res.json({ 
//       success: true, 
//       message: 'School and admin account deleted successfully' 
//     });
//   } catch (err) {
//     console.error('Delete school failed:', {
//       schoolCode,
//       error: err.message,
//       code: err.code,
//       stack: err.stack ? err.stack.substring(0, 400) : null
//     });

//     return res.status(err.code || 500).json({ 
//       error: err.message || 'Delete failed - check server logs'
//     });
//   }
// });

// app.post('/create-user', async (req, res) => {
//   const { idToken, schoolId, academicYearId, uid, email, name, dob, gender, role, password } = req.body || {};

//   if (!idToken || !schoolId || !academicYearId || !uid || !email || !name || !dob || !role) {
//     return res.status(400).json({ error: 'Missing required fields' });
//   }

//   try {
//     await verifyAdmin(idToken);

//     const userInYearRef = db.collection('schools')
//       .doc(schoolId)
//       .collection('academic_years')
//       .doc(academicYearId)
//       .collection('users')
//       .doc(uid);

//     const userInYearSnap = await userInYearRef.get();

//     if (userInYearSnap.exists) {
//       return res.status(409).json({ error: 'User ID already exists in this academic year' });
//     }

//     try {
//       await auth.getUserByEmail(email);
//       return res.status(409).json({ error: 'This email is already in use. Please use another email.' });
//     } catch (err) {
//       if (err.code !== 'auth/user-not-found') throw err;
//     }

//     const generatedPassword = password || dob.replace(/\//g, '');

//     const newAuthUser = await auth.createUser({
//       email,
//       password: generatedPassword,
//     });

//     const authUid = newAuthUser.uid;

//     const customClaims = { school: schoolId };

//     if (role === 'principal' || role === 'admin') {
//       customClaims.admin = true;
//     }

//     await auth.setCustomUserClaims(authUid, customClaims);

//     await db.collection('users').doc(authUid).set({
//       uid: uid,
//       auth_uid: authUid,
//       email: email,
//       name: name,
//       dob: dob,
//       gender: gender || null,
//       schoolId: schoolId,
//       role: role,
//       created_at: new Date(),
//     }, { merge: true });

//     await userInYearRef.set({
//       uid: uid,
//       auth_uid: authUid,
//       email: email,
//       name: name,
//       dob: dob,
//       gender: gender || null,
//       role: role,
//       created_at: new Date(),
//     });

//     const normalizedRole = role.toLowerCase().trim();

//     const yearRef = db.collection('schools')
//       .doc(schoolId)
//       .collection('academic_years')
//       .doc(academicYearId);

//     if (normalizedRole === 'student') {
//       await yearRef.collection('students').doc(uid).set({
//         student_id: uid,
//         uid: uid,
//         auth_uid: authUid,
//         email: email,
//         name: name,
//         dob: dob,
//         gender: gender || '',
//         role: 'student',
//         class: '',
//         section: '',
//         created_at: new Date(),
//       });
//     }

//     if (normalizedRole === 'teacher' || normalizedRole === 'principal') {
//       await yearRef.collection('staff').doc(uid).set({
//         staff_id: uid,
//         uid: uid,
//         auth_uid: authUid,
//         email: email,
//         name: name,
//         dob: dob,
//         gender: gender || '',
//         role: normalizedRole,
//         department: '',
//         blood_group: '',
//         contact: '',
//         address: '',
//         joining_date: '',
//         created_at: new Date(),
//       });
//     }

//     return res.json({
//       success: true,
//       message: 'User created successfully',
//       uid,
//       auth_uid: authUid,
//     });

//   } catch (err) {
//     console.error('Error creating user:', err);
//     return res.status(err.code || 500).json({
//       error: err.message || 'Failed to create user'
//     });
//   }
// });

// // app.post('/create-user', async (req, res) => {
// //   const { idToken, schoolId, academicYearId, uid, email, name, dob,gender, role, password } = req.body || {};
// //   if (!idToken || !schoolId || !academicYearId || !uid || !email || !name || !dob || !role) {
// //     return res.status(400).json({ error: 'Missing required fields' });
// //   }
// //   try {
// //     await verifyAdmin(idToken);
// //     const userInYearRef = db.collection('schools').doc(schoolId)
// //       .collection('academic_years').doc(academicYearId)
// //       .collection('users').doc(uid);
// //     const userInYearSnap = await userInYearRef.get();
// //     if (userInYearSnap.exists) {
// //       return res.status(409).json({ error: 'User ID already exists in this academic year' });
// //     }
// //     try {
// //       await auth.getUserByEmail(email);
// //       return res.status(409).json({ error: 'This email is already in use. Please use another email.' });
// //     } catch (err) {
// //       if (err.code !== 'auth/user-not-found') throw err;
// //     }
// //     const generatedPassword = password || dob.replace(/\//g, '');
// //     const newAuthUser = await auth.createUser({
// //       email,
// //       password: generatedPassword,
// //     });
// //     const authUid = newAuthUser.uid;
// //     const customClaims = { school: schoolId };
// //     if (role === 'principal' || role === 'admin') {
// //       customClaims.admin = true;
// //     }
// //     await auth.setCustomUserClaims(authUid, customClaims);
// //     await db.collection('users').doc(authUid).set({
// //       uid: uid,
// //       auth_uid: authUid,
// //       email: email,
// //       name: name,
// //       dob: dob,
// //       gender: gender || null,
// //       schoolId: schoolId,
// //       role: role,
// //       created_at: new Date(),
// //     }, { merge: true });
// //     await userInYearRef.set({
// //       uid: uid,
// //       auth_uid: authUid,
// //       email: email,
// //       name: name,
// //       dob: dob,
// //       gender: gender || null,
// //       role: role,
// //       created_at: new Date(),
// //     });
// //     return res.json({
// //       success: true,
// //       message: 'User created successfully',
// //       uid,
// //       auth_uid: authUid,
// //     });
// //   } catch (err) {
// //     console.error('Error creating user:', err);
// //     return res.status(err.code || 500).json({ error: err.message || 'Failed to create user' });
// //   }
// // });

// app.post('/update-user', async (req, res) => {
//   const { idToken, schoolId, academicYearId, uid, email, name, dob, gender, role } = req.body || {};

//   if (!idToken || !schoolId || !academicYearId || !uid) {
//     return res.status(400).json({ error: 'Missing required fields' });
//   }

//   try {
//     await verifyAdmin(idToken);

//     const yearRef = db.collection('schools').doc(schoolId)
//       .collection('academic_years').doc(academicYearId);

//     const userRef = yearRef.collection('users').doc(uid);
//     const userSnap = await userRef.get();

//     if (!userSnap.exists) {
//       return res.status(404).json({ error: 'User not found' });
//     }

//     const existing = userSnap.data();
//     const authUid = existing.auth_uid;
//     const currentDob = existing.dob;

//     const updateData = { updated_at: new Date() };

//     if (email) updateData.email = email;
//     if (name) updateData.name = name;
//     if (dob) updateData.dob = dob;
//     if (gender) updateData.gender = gender;
//     if (role) updateData.role = role;

//     // 1️⃣ Update users subcollection
//     await userRef.update(updateData);

//     // 2️⃣ Update role collections
//     if (existing.role === 'student') {
//       await yearRef.collection('students').doc(uid).update(updateData).catch(() => {});
//     }

//     if (existing.role === 'teacher' || existing.role === 'principal') {
//       await yearRef.collection('staff').doc(uid).update(updateData).catch(() => {});
//     }

//     // 3️⃣ Update global users collection
//     if (authUid) {
//       await db.collection('users').doc(authUid).update(updateData).catch(() => {});

//       const authUpdates = {};

//       if (email) authUpdates.email = email;

//       // ✅ FIX: If DOB changed → update password in Auth
//       if (dob && dob !== currentDob) {
//         const newPassword = dob.replace(/\//g, '');
//         authUpdates.password = newPassword;
//       }

//       if (Object.keys(authUpdates).length > 0) {
//         await auth.updateUser(authUid, authUpdates);
//       }
//     }

//     return res.json({
//       success: true,
//       message: 'User updated successfully (including password if DOB changed)',
//       uid,
//     });

//   } catch (err) {
//     console.error('Error updating user:', err);
//     return res.status(err.code || 500).json({
//       error: err.message || 'Failed to update user'
//     });
//   }
// });

// app.post('/delete-user', async (req, res) => {
//   const { idToken, schoolId, academicYearId, uid } = req.body || {};

//   if (!idToken || !schoolId || !academicYearId || !uid) {
//     return res.status(400).json({ error: 'Missing required fields' });
//   }

//   try {
//     await verifyAdmin(idToken);

//     const yearRef = db.collection('schools').doc(schoolId)
//       .collection('academic_years').doc(academicYearId);

//     const userRef = yearRef.collection('users').doc(uid);
//     const userSnap = await userRef.get();

//     if (!userSnap.exists) {
//       return res.status(404).json({ error: 'User not found' });
//     }

//     const userData = userSnap.data();
//     const authUid = userData.auth_uid;
//     const role = (userData.role || '').toLowerCase();

//     // 1️⃣ Delete from users subcollection
//     await userRef.delete();

//     // 2️⃣ Delete from role-based collection
//     if (role === 'student') {
//       await yearRef.collection('students').doc(uid).delete().catch(() => {});
//     }

//     if (role === 'teacher' || role === 'principal') {
//       await yearRef.collection('staff').doc(uid).delete().catch(() => {});
//     }

//     // 3️⃣ Delete from global users collection
//     if (authUid) {
//       await db.collection('users').doc(authUid).delete().catch(() => {});
//       await auth.deleteUser(authUid).catch(() => {});
//     }

//     return res.json({ 
//       success: true, 
//       message: 'User deleted successfully from all collections' 
//     });

//   } catch (err) {
//     console.error('Error deleting user:', err);
//     return res.status(err.code || 500).json({ 
//       error: err.message || 'Failed to delete user' 
//     });
//   }
// });

// app.post('/create-student', async (req, res) => {
//   const {
//     idToken, schoolId, academicYearId, student_id, email, name, dob, role,
//     className, section, gender, blood_group, contact, address, password, ...otherFields
//   } = req.body || {};
//   if (!idToken || !schoolId || !academicYearId || !student_id || !email || !name || !dob) {
//     return res.status(400).json({ error: 'Missing required fields' });
//   }
//   try {
//     await verifyAdmin(idToken);
//     const studentInYearRef = db.collection('schools').doc(schoolId)
//       .collection('academic_years').doc(academicYearId)
//       .collection('students').doc(student_id);
//     const studentInYearSnap = await studentInYearRef.get();
//     if (studentInYearSnap.exists) {
//       return res.status(409).json({ error: 'Student ID already exists' });
//     }
//     try {
//       await auth.getUserByEmail(email);
//       return res.status(409).json({ error: 'This email is already in use. Please use another email.' });
//     } catch (err) {
//       if (err.code !== 'auth/user-not-found') throw err;
//     }
//     const generatedPassword = password || dob.replace(/\//g, '');
//     const newAuthUser = await auth.createUser({
//       email,
//       password: generatedPassword,
//     });
//     const authUid = newAuthUser.uid;
//     const customClaims = { school: schoolId };
//     await auth.setCustomUserClaims(authUid, customClaims);
//     await db.collection('users').doc(authUid).set({
//       uid: student_id,
//       auth_uid: authUid,
//       email,
//       name,
//       dob,
//       schoolId,
//       role: role || 'student',
//       created_at: new Date(),
//     }, { merge: true });
//     const userRef = db.collection('schools').doc(schoolId)
//       .collection('academic_years').doc(academicYearId)
//       .collection('users').doc(student_id);
//     await userRef.set({
//       uid: student_id,
//       student_id,
//       auth_uid: authUid,
//       email,
//       name,
//       dob,
//       role: role || 'student',
//       created_at: new Date(),
//     });
//     const studentData = {
//       student_id,
//       uid: student_id,
//       auth_uid: authUid,
//       email,
//       name,
//       dob,
//       role: role || 'student',
//       class: className || '',
//       section: section || '',
//       gender: gender || '',
//       blood_group: blood_group || '',
//       contact: contact || '',
//       address: address || '',
//       created_at: new Date(),
//       ...otherFields,
//     };
//     await studentInYearRef.set(studentData);
//     return res.json({
//       success: true,
//       message: 'Student created successfully',
//       student_id,
//       auth_uid: authUid,
//     });
//   } catch (err) {
//     console.error('Error creating student:', err);
//     return res.status(err.code || 500).json({ error: err.message || 'Failed to create student' });
//   }
// });

// app.post('/create-staff', async (req, res) => {
//   const {
//     idToken, schoolId, academicYearId, staff_id, email, name, dob, role,
//     department, gender, blood_group, contact, address, joining_date, password, ...otherFields
//   } = req.body || {};
//   if (!idToken || !schoolId || !academicYearId || !staff_id || !email || !name || !dob) {
//     return res.status(400).json({ error: 'Missing required fields' });
//   }
//   try {
//     await verifyAdmin(idToken);
//     const staffInYearRef = db.collection('schools').doc(schoolId)
//       .collection('academic_years').doc(academicYearId)
//       .collection('staff').doc(staff_id);
//     const staffInYearSnap = await staffInYearRef.get();
//     if (staffInYearSnap.exists) {
//       return res.status(409).json({ error: 'Staff ID already exists' });
//     }
//     try {
//       await auth.getUserByEmail(email);
//       return res.status(409).json({ error: 'This email is already in use. Please use another email.' });
//     } catch (err) {
//       if (err.code !== 'auth/user-not-found') throw err;
//     }
//     const generatedPassword = password || dob.replace(/\//g, '');
//     const newAuthUser = await auth.createUser({
//       email,
//       password: generatedPassword,
//     });
//     const authUid = newAuthUser.uid;
//     const customClaims = { school: schoolId };
//     if (role === 'principal') {
//       customClaims.admin = true;
//     }
//     await auth.setCustomUserClaims(authUid, customClaims);
//     await db.collection('users').doc(authUid).set({
//       uid: staff_id,
//       auth_uid: authUid,
//       email,
//       name,
//       dob,
//       schoolId,
//       role: role || 'teacher',
//       created_at: new Date(),
//     }, { merge: true });
//     const userRef = db.collection('schools').doc(schoolId)
//       .collection('academic_years').doc(academicYearId)
//       .collection('users').doc(staff_id);
//     await userRef.set({
//       uid: staff_id,
//       staff_id,
//       auth_uid: authUid,
//       email,
//       name,
//       dob,
//       gender: gender || '',
//       role: role || 'teacher',
//       created_at: new Date(),
//     });
//     const staffData = {
//       staff_id,
//       uid: staff_id,
//       auth_uid: authUid,
//       email,
//       name,
//       dob,
//       gender: gender || '',
//       role: role || 'teacher',
//       department: department || '',
//       blood_group: blood_group || '',
//       contact: contact || '',
//       address: address || '',
//       joining_date: joining_date || '',
//       created_at: new Date(),
//       ...otherFields,
//     };
//     await staffInYearRef.set(staffData);
//     return res.json({
//       success: true,
//       message: 'Staff created successfully',
//       staff_id,
//       auth_uid: authUid,
//     });
//   } catch (err) {
//     console.error('Error creating staff:', err);
//     return res.status(err.code || 500).json({ error: err.message || 'Failed to create staff' });
//   }
// });

// app.post('/bulk-create-users', async (req, res) => {
//   const { idToken, schoolId, academicYearId, users } = req.body || {};

//   if (!idToken || !schoolId || !academicYearId || !users || !Array.isArray(users)) {
//     return res.status(400).json({ error: 'Missing required fields or invalid users array' });
//   }

//   try {
//     await verifyAdmin(idToken);

//     const results = {
//       success: [],
//       failed: [],
//     };

//     // Helper – normalize date string to DD/MM/YYYY
//     const normalizeDOB = (input) => {
//       if (!input) return '';
//       const str = String(input).trim().replace(/\s+/g, '');
//       const parts = str.split(/[-\/]/);
//       if (parts.length !== 3) return str;

//       let [d, m, y] = parts.map(p => p.trim());
//       // Detect YYYY-MM-DD vs DD-MM-YYYY
//       if (d.length === 4) [y, m, d] = [d, m, y];

//       d = d.padStart(2, '0');
//       m = m.padStart(2, '0');
//       return `${d}/${m}/${y}`;
//     };

//     for (const user of users) {
//       try {
//         let {
//           uid,
//           email,
//           name,
//           dob,
//           role,
//           gender = '',           
//           password,
//         } = user;

//         uid   = (uid   || '').trim().toUpperCase();
//         email = (email || '').trim().toLowerCase();
//         name  = (name  || '').trim();
//         role  = (role  || '').trim().toLowerCase();

//         if (!uid || !email || !name || !dob || !role) {
//           throw new Error('Missing required fields (uid, email, name, dob, role)');
//         }

//         if (!['student', 'teacher', 'principal'].includes(role)) {
//           throw new Error(`Invalid role: ${role}`);
//         }

//         dob = normalizeDOB(dob);
//         if (!dob) throw new Error('Invalid date of birth format');

//         const userRef = db.collection('schools').doc(schoolId)
//           .collection('academic_years').doc(academicYearId)
//           .collection('users').doc(uid);

//         const userSnap = await userRef.get();
//         let authUid;

//         if (userSnap.exists) {
//           const existing = userSnap.data();
//           authUid = existing.auth_uid;

//           if (!authUid) throw new Error('Existing user missing auth_uid');

//           const updateData = { updated_at: new Date() };

//           if (email && email !== (existing.email || ''))           updateData.email = email;
//           if (name  && name  !== (existing.name  || ''))            updateData.name  = name;
//           if (dob   && dob   !== normalizeDOB(existing.dob || '')) updateData.dob   = dob;
//           if (role  && role  !== (existing.role  || ''))            updateData.role  = role;
//           if (gender !== undefined)                                 updateData.gender = gender.trim();

//           if (Object.keys(updateData).length > 1) {
//             await userRef.update(updateData);

//             if (authUid) {
//               const authUpdates = {};
//               if (updateData.email) authUpdates.email = updateData.email;
//               if (password)         authUpdates.password = password;

//               if (Object.keys(authUpdates).length > 0) {
//                 await auth.updateUser(authUid, authUpdates);
//               }
//             }

//             await db.collection('users').doc(authUid).update(updateData);
//           }

//           results.success.push({ uid, action: 'updated', auth_uid: authUid });
//         } else {
//           try {
//             await auth.getUserByEmail(email);
//             throw new Error('Email already in use');
//           } catch (err) {
//             if (err.code !== 'auth/user-not-found') throw err;
//           }

//           const generatedPassword = password || dob.replace(/\//g, '');
//           const newAuthUser = await auth.createUser({ email, password: generatedPassword });
//           authUid = newAuthUser.uid;

//           const customClaims = { school: schoolId };
//           if (role === 'principal') customClaims.admin = true;

//           await auth.setCustomUserClaims(authUid, customClaims);

//           await db.collection('users').doc(authUid).set({
//             uid,
//             auth_uid: authUid,
//             email,
//             name,
//             dob,
//             gender: gender.trim() || null,
//             schoolId,
//             role,
//             created_at: new Date(),
//           }, { merge: true });

//           await userRef.set({
//             uid,
//             auth_uid: authUid,
//             email,
//             name,
//             dob,
//             gender: gender.trim() || '',
//             role,
//             created_at: new Date(),
//           });

//           if (role === 'student') {
//             const studentRef = db.collection('schools').doc(schoolId)
//               .collection('academic_years').doc(academicYearId)
//               .collection('students').doc(uid);

//             await studentRef.set({
//               student_id: uid,
//               uid,
//               auth_uid: authUid,
//               email,
//               name,
//               dob,
//               gender: gender.trim() || '',
//               role: 'student',
//               class: '',
//               section: '',
//               created_at: new Date(),
//             });
//           } else {
//             // teacher or principal
//             const staffRef = db.collection('schools').doc(schoolId)
//               .collection('academic_years').doc(academicYearId)
//               .collection('staff').doc(uid);

//             await staffRef.set({
//               staff_id: uid,
//               uid,
//               auth_uid: authUid,
//               email,
//               name,
//               dob,
//               gender: gender.trim() || '',
//               role,
//               department: '',
//               created_at: new Date(),
//             });
//           }

//           results.success.push({ uid, action: 'created', auth_uid: authUid });
//         }
//       } catch (err) {
//         results.failed.push({
//           uid: user?.uid || 'unknown',
//           error: err.message || 'Unknown error'
//         });
//       }
//     }

//     res.json({
//       success: true,
//       results,
//       summary: {
//         created: results.success.filter(r => r.action === 'created').length,
//         updated: results.success.filter(r => r.action === 'updated').length,
//         failed:  results.failed.length,
//       }
//     });

//   } catch (err) {
//     console.error('Bulk create fatal error:', err);
//     res.status(500).json({ error: err.message || 'Bulk operation failed' });
//   }
// });


// app.post('/bulk-create-students', async (req, res) => {
//   const { idToken, schoolId, academicYearId, students: studentList } = req.body || {};

//   if (!idToken || !schoolId || !academicYearId || !studentList || !Array.isArray(studentList)) {
//     return res.status(400).json({ error: 'Missing required fields or invalid students array' });
//   }

//   try {
//     await verifyAdmin(idToken);

//     const results = {
//       success: [],
//       failed: [],
//     };

//     const normalizeDOB = (input) => {
//       if (!input) return '';
//       const str = String(input).trim().replace(/\s+/g, '');
//       const parts = str.split(/[-\/]/);
//       if (parts.length !== 3) return str;
//       let [d, m, y] = parts.map(p => p.trim());
//       if (d.length === 4) [y, m, d] = [d, m, y];
//       d = d.padStart(2, '0');
//       m = m.padStart(2, '0');
//       return `${d}/${m}/${y}`;
//     };

//     for (const item of studentList) {
//       try {
//         let {
//           student_id: uid,
//           name,
//           email,
//           dob,
//           gender = '',
//           password,
//           blood_group = '',
//           address = '',
//           father_name = '',
//           father_occupation = '',
//           mother_name = '',
//           mother_occupation = '',
//           family_income = '',
//           contact = '',
//           class: className = '',
//           section = '',
//           ...extraFields
//         } = item;

//         uid = (uid || '').trim().toUpperCase();
//         email = (email || '').trim().toLowerCase();
//         name = (name || '').trim();

//         if (!uid || !email || !name || !dob) {
//           throw new Error('Missing required fields (student_id, email, name, dob)');
//         }

//         dob = normalizeDOB(dob);
//         if (!dob) throw new Error('Invalid date of birth format');

//         const userRef = db.collection('schools').doc(schoolId)
//           .collection('academic_years').doc(academicYearId)
//           .collection('users').doc(uid);

//         const userSnap = await userRef.get();
//         let authUid;

//         if (userSnap.exists) {
//           const existing = userSnap.data();
//           authUid = existing.auth_uid;

//           if (!authUid) throw new Error('Existing record missing auth_uid');

//           const userUpdate = { updated_at: new Date() };
//           if (email && email !== (existing.email || '')) userUpdate.email = email;
//           if (name  && name  !== (existing.name  || ''))  userUpdate.name  = name;
//           if (dob   && dob   !== normalizeDOB(existing.dob || '')) userUpdate.dob = dob;
//           if (gender) userUpdate.gender = gender.trim();

//           if (Object.keys(userUpdate).length > 1) {
//             await userRef.update(userUpdate);

//             if (authUid) {
//               const authUpdates = {};
//               if (userUpdate.email) authUpdates.email = userUpdate.email;
//               if (password) authUpdates.password = password;
//               if (Object.keys(authUpdates).length > 0) {
//                 await auth.updateUser(authUid, authUpdates);
//               }
//             }

//             await db.collection('users').doc(authUid).update(userUpdate);
//           }

//           results.success.push({ uid, action: 'updated', auth_uid: authUid });
//         } else {
//           try {
//             await auth.getUserByEmail(email);
//             throw new Error('Email already in use');
//           } catch (err) {
//             if (err.code !== 'auth/user-not-found') throw err;
//           }

//           const generatedPassword = password || dob.replace(/\//g, '');
//           const newAuthUser = await auth.createUser({ email, password: generatedPassword });
//           authUid = newAuthUser.uid;

//           const customClaims = { school: schoolId };
//           await auth.setCustomUserClaims(authUid, customClaims);

//           await db.collection('users').doc(authUid).set({
//             uid,
//             auth_uid: authUid,
//             email,
//             name,
//             dob,
//             gender: gender.trim() || null,
//             schoolId,
//             role: 'student',
//             created_at: new Date(),
//           }, { merge: true });

//           await userRef.set({
//             uid,
//             student_id: uid,
//             auth_uid: authUid,
//             email,
//             name,
//             dob,
//             gender: gender.trim() || '',
//             role: 'student',
//             class: className,
//             section,
//             contact: contact || null,
//             created_at: new Date(),
//           });

//           results.success.push({ uid, action: 'created', auth_uid: authUid });
//         }

//         const studentRef = db.collection('schools').doc(schoolId)
//           .collection('academic_years').doc(academicYearId)
//           .collection('students').doc(uid);

//         const studentData = {
//           student_id: uid,
//           uid,
//           auth_uid: authUid,
//           email,
//           name,
//           dob,
//           gender: gender.trim() || '',
//           blood_group: blood_group.trim() || '',
//           address: address.trim() || '',
//           father_name: father_name.trim() || '',
//           father_occupation: father_occupation.trim() || '',
//           mother_name: mother_name.trim() || '',
//           mother_occupation: mother_occupation.trim() || '',
//           family_income: family_income.trim() || '',
//           contact: contact.trim() || '',
//           class: className,
//           section,
//           ...extraFields,
//           updated_at: new Date(),
//         };

//         if (userSnap.exists) {
//           await studentRef.update(studentData);
//         } else {
//           studentData.created_at = new Date();
//           await studentRef.set(studentData);
//         }

//       } catch (err) {
//         results.failed.push({
//           uid: item?.student_id || item?.uid || 'unknown',
//           error: err.message || 'Unknown error'
//         });
//       }
//     }

//     res.json({
//       success: true,
//       results,
//       summary: {
//         created: results.success.filter(r => r.action === 'created').length,
//         updated: results.success.filter(r => r.action === 'updated').length,
//         failed: results.failed.length,
//       }
//     });

//   } catch (err) {
//     console.error('Bulk students fatal error:', err);
//     res.status(500).json({ error: err.message || 'Bulk students operation failed' });
//   }
// });

// app.post('/promote-admission-to-student', async (req, res) => {
//   const {
//     idToken,
//     schoolId,
//     academicYearId,
//     studentId,
//     tempId,
//     name,
//     email,
//     dob,
//     gender,
//     blood_group,
//     address,
//     contact,
//     father_name,
//     father_occupation,
//     mother_name,
//     mother_occupation,
//     family_income,
//     class: className,
//     section,
//     class_teacher_name = '',
//   } = req.body || {};

//   if (!idToken || !schoolId || !academicYearId || !studentId || !name || !email || !dob || !className || !section) {
//     return res.status(400).json({ error: 'Missing required fields' });
//   }

//   try {
//     await verifyAdmin(idToken);

//     const normalizedStudentId = studentId.trim().toUpperCase();

//     const normalizeDOB = (input) => {
//       const str = String(input).trim().replace(/\s+/g, '');
//       const parts = str.split(/[-\/]/);
//       if (parts.length !== 3) return str;

//       let [a, b, c] = parts;

//       if (a.length === 4) {
//         return `${c.padStart(2, '0')}/${b.padStart(2, '0')}/${a}`;
//       }

//       return `${a.padStart(2, '0')}/${b.padStart(2, '0')}/${c}`;
//     };

//     const normalizedDob = normalizeDOB(dob);
//     const generatedPassword = normalizedDob.replace(/\//g, '');

//     const studentRef = db.collection('schools').doc(schoolId)
//       .collection('academic_years').doc(academicYearId)
//       .collection('students').doc(normalizedStudentId);

//     if ((await studentRef.get()).exists) {
//       return res.status(409).json({ error: 'Student ID already exists' });
//     }

//     try {
//       await auth.getUserByEmail(email);
//       return res.status(409).json({ error: 'Email already in use' });
//     } catch (err) {
//       if (err.code !== 'auth/user-not-found') throw err;
//     }

//     const newAuthUser = await auth.createUser({
//       email,
//       password: generatedPassword,
//     });

//     const authUid = newAuthUser.uid;

//     await auth.setCustomUserClaims(authUid, { school: schoolId });

//     await db.collection('users').doc(authUid).set({
//       uid: normalizedStudentId,
//       auth_uid: authUid,
//       email: email.trim(),
//       name: name.trim(),
//       dob: normalizedDob,
//       gender: gender || null,
//       schoolId,
//       role: 'student',
//       created_at: new Date(),
//     }, { merge: true });

//     await db.collection('schools').doc(schoolId)
//       .collection('academic_years').doc(academicYearId)
//       .collection('users').doc(normalizedStudentId).set({
//         uid: normalizedStudentId,
//         student_id: normalizedStudentId,
//         auth_uid: authUid,
//         email: email.trim(),
//         name: name.trim(),
//         dob: normalizedDob,
//         gender: gender || '',
//         role: 'student',
//         class: className.trim(),
//         section: section.trim(),
//         created_at: new Date(),
//       });

//     await db.collection('schools').doc(schoolId)
//       .collection('academic_years').doc(academicYearId)
//       .collection('students').doc(normalizedStudentId).set({
//         student_id: normalizedStudentId,
//         uid: normalizedStudentId,
//         auth_uid: authUid,
//         email: email.trim(),
//         name: name.trim(),
//         dob: normalizedDob,
//         gender: gender || '',
//         blood_group: blood_group || '',
//         address: address || '',
//         contact: contact || '',
//         father_name: father_name || '',
//         father_occupation: father_occupation || '',
//         mother_name: mother_name || '',
//         mother_occupation: mother_occupation || '',
//         family_income: family_income || '',
//         class: className.trim(),
//         section: section.trim(),
//         class_teacher_name: class_teacher_name.trim(),
//         created_at: new Date(),
//       });

//     return res.json({
//       success: true,
//       message: 'Student promoted successfully',
//       studentId: normalizedStudentId,
//       authUid,
//       generatedPassword,
//     });

//   } catch (err) {
//     console.error('Promotion error:', err);
//     return res.status(err.code || 500).json({ error: err.message || 'Promotion failed' });
//   }
// });


// app.get('/', (req, res) => {
//   res.send('<h1>SERVER RUNNING</h1>');
// });

// const PORT = process.env.PORT || 5000;
// app.listen(PORT, '0.0.0.0', () => {
//   console.log(`ADMIN SERVER RUNNING → http://localhost:${PORT}`);
// });



// staff with bulk upload 

const express = require('express');
const admin = require('firebase-admin');
const cors = require('cors');
const multer = require('multer');
require('dotenv').config();

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '2mb' }));

if (!process.env.FIREBASE_KEY) {
  process.exit(1);
}

let serviceAccount;
try {
  serviceAccount = JSON.parse(process.env.FIREBASE_KEY);
  serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
} catch {
  process.exit(1);
}

const STORAGE_BUCKET = process.env.REACT_APP_FIREBASE_STORAGE_BUCKET;

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  storageBucket: STORAGE_BUCKET
});

const db = admin.firestore();
const auth = admin.auth();
const bucket = admin.storage().bucket();

const SUPERADMIN_EMAIL = 'moorthyn007@gmail.com';
const SUPERADMIN_PASSWORD = '23102001';

async function ensureSuperAdmin() {
  try {
    let userRecord;
    try {
      userRecord = await auth.getUserByEmail(SUPERADMIN_EMAIL);
      console.log('Superadmin already exists');
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
      userRecord = await auth.createUser({
        email: SUPERADMIN_EMAIL,
        password: SUPERADMIN_PASSWORD,
      });
      console.log('Superadmin created');
    }

    const user = await auth.getUser(userRecord.uid);
    if (!user.customClaims || user.customClaims.superadmin !== true) {
      await auth.setCustomUserClaims(userRecord.uid, { superadmin: true });
    }

    const docRef = db.collection('users').doc('SUPERADMIN');
    const snap = await docRef.get();

    if (!snap.exists) {
      await docRef.set({
        uid: 'SUPERADMIN',
        auth_uid: userRecord.uid,
        email: SUPERADMIN_EMAIL,
        name: 'Super Admin',
        role: 'superadmin',
        created_at: new Date(),
      });
    }
  } catch {}
}

ensureSuperAdmin();

async function verifySuperAdmin(idToken) {
  if (!idToken) throw { code: 401, message: 'Missing idToken' };
  const decoded = await auth.verifyIdToken(idToken);
  if (decoded.superadmin === true) return decoded;
  throw { code: 403, message: 'Superadmin access only' };
}

async function verifyAdmin(idToken) {
  if (!idToken) throw { code: 401, message: 'Missing idToken' };
  const decoded = await auth.verifyIdToken(idToken);
  if (decoded.admin === true || decoded.superadmin === true) return decoded;
  throw { code: 403, message: 'Admin access required' };
}

// Multer setup for logo uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
});

function uploadSingle(fieldName) {
  return (req, res, next) => {
    upload.single(fieldName)(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        return res.status(400).json({ error: `Upload error: ${err.message}` });
      } else if (err) {
        return res.status(400).json({ error: err.message });
      }
      next();
    });
  };
}

app.post('/create-school', uploadSingle('logo'), async (req, res) => {
  const { idToken, schoolCode, schoolName, email, password } = req.body || {};
  const logoFile = req.file;

  if (!idToken || !schoolCode || !schoolName || !email || !password) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    const decoded = await verifySuperAdmin(idToken);

    try {
      await auth.getUserByEmail(email);
      return res.status(409).json({ error: 'Email already in use' });
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
    }

    const createdAuthUser = await auth.createUser({ email, password });
    const adminUid = createdAuthUser.uid;

    await auth.setCustomUserClaims(adminUid, {
      admin: true,
      school: schoolCode
    });

    let logoUrl = null;

    if (logoFile) {
      const extension = (logoFile.originalname.split('.').pop() || 'png').toLowerCase();
      const fileName = `school-logos/${schoolCode}-${Date.now()}.${extension}`;
      const fileRef = bucket.file(fileName);

      await fileRef.save(logoFile.buffer, {
        metadata: { contentType: logoFile.mimetype }
      });

      await fileRef.makePublic();
      logoUrl = `https://storage.googleapis.com/${bucket.name}/${fileName}`;
    }

    // Save school
    await db.collection('schools').doc(schoolCode).set({
      name: schoolName.trim(),
      schoolCode,
      adminEmail: email.trim(),
      adminUid,
      logoUrl,
      createdAt: new Date(),
    });

    // ✅ FIX: Use adminUid as document ID
    await db.collection('users').doc(adminUid).set({
      uid: adminUid,
      auth_uid: adminUid,
      email: email.trim(),
      name: schoolName.trim(),
      role: 'admin',
      schoolId: schoolCode,
      created_at: new Date(),
    });

    return res.json({
      success: true,
      message: 'School and admin created successfully',
      schoolCode,
      adminUid,
      logoUrl,
    });

  } catch (err) {
    return res.status(err.code || 500).json({
      error: err.message || 'Server error'
    });
  }
});

app.post('/update-school', uploadSingle('logo'), async (req, res) => {
  const { idToken, schoolCode, schoolName, email, password } = req.body || {};
  const logoFile = req.file;

  if (!idToken || !schoolCode || !schoolName || !email) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    await verifySuperAdmin(idToken);

    const schoolRef = db.collection('schools').doc(schoolCode);
    const schoolSnap = await schoolRef.get();

    if (!schoolSnap.exists) {
      return res.status(404).json({ error: 'School not found' });
    }

    const schoolData = schoolSnap.data();
    const adminUid = schoolData.adminUid;

    if (!adminUid) {
      return res.status(500).json({ error: 'Admin UID missing in school document' });
    }

    // Update Firebase Auth
    const authUpdates = { email: email.trim() };
    if (password && password.trim() !== '') {
      authUpdates.password = password.trim();
    }

    await auth.updateUser(adminUid, authUpdates);

    const updateFields = {
      name: schoolName.trim(),
      adminEmail: email.trim(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    if (logoFile) {
      const extension = (logoFile.originalname.split('.').pop() || 'png').toLowerCase();
      const fileName = `school-logos/${schoolCode}-${Date.now()}.${extension}`;
      const fileRef = bucket.file(fileName);

      await fileRef.save(logoFile.buffer, {
        metadata: { contentType: logoFile.mimetype }
      });

      await fileRef.makePublic();
      updateFields.logoUrl = `https://storage.googleapis.com/${bucket.name}/${fileName}`;
    }

    // Update school document
    await schoolRef.update(updateFields);

    // ✅ FIX: Update user document using adminUid
    await db.collection('users').doc(adminUid).set({
      name: schoolName.trim(),
      email: email.trim(),
      updated_at: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    return res.json({
      success: true,
      message: 'School updated successfully'
    });

  } catch (err) {
    console.error('update-school error:', {
      schoolCode,
      errCode: err.code,
      message: err.message,
      stack: err.stack ? err.stack.substring(0, 500) : null
    });

    return res.status(500).json({
      error: err.message || 'Update failed'
    });
  }
});

app.post('/delete-school', async (req, res) => {
  const { idToken, schoolCode, schoolName } = req.body || {};

  if (!idToken || !schoolCode || !schoolName) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    await verifySuperAdmin(idToken);

    const schoolRef = db.collection('schools').doc(schoolCode);
    const schoolSnap = await schoolRef.get();

    if (!schoolSnap.exists) {
      return res.status(404).json({ error: 'School not found' });
    }

    const schoolData = schoolSnap.data();
    const adminUid = schoolData.adminUid;

    if (adminUid) {
      try {
        await auth.deleteUser(adminUid);
      } catch (err) {
        console.warn('Firebase Auth user deletion failed:', err.message);
      }
    }

    await schoolRef.delete();

    if (adminUid) {
      try {
        await db.collection('users').doc(adminUid).delete();
      } catch (err) {
        console.warn('Global users document deletion failed:', err.message);
      }
    }

    await db.collection('users').doc(schoolName).delete()
      .catch(err => {
        console.warn('Legacy users doc by name deletion attempt failed (can be ignored):', err.message);
      });

    return res.json({ 
      success: true, 
      message: 'School and admin account deleted successfully' 
    });
  } catch (err) {
    console.error('Delete school failed:', {
      schoolCode,
      error: err.message,
      code: err.code,
      stack: err.stack ? err.stack.substring(0, 400) : null
    });

    return res.status(err.code || 500).json({ 
      error: err.message || 'Delete failed - check server logs'
    });
  }
});

app.post('/create-user', async (req, res) => {
  const { idToken, schoolId, academicYearId, uid, email, name, dob, gender, role, password } = req.body || {};

  if (!idToken || !schoolId || !academicYearId || !uid || !email || !name || !dob || !role) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    await verifyAdmin(idToken);

    const userInYearRef = db.collection('schools')
      .doc(schoolId)
      .collection('academic_years')
      .doc(academicYearId)
      .collection('users')
      .doc(uid);

    const userInYearSnap = await userInYearRef.get();

    if (userInYearSnap.exists) {
      return res.status(409).json({ error: 'User ID already exists in this academic year' });
    }

    try {
      await auth.getUserByEmail(email);
      return res.status(409).json({ error: 'This email is already in use. Please use another email.' });
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
    }

    const generatedPassword = password || dob.replace(/\//g, '');

    const newAuthUser = await auth.createUser({
      email,
      password: generatedPassword,
    });

    const authUid = newAuthUser.uid;

    const customClaims = { school: schoolId };

    if (role === 'principal' || role === 'admin') {
      customClaims.admin = true;
    }

    await auth.setCustomUserClaims(authUid, customClaims);

    await db.collection('users').doc(authUid).set({
      uid: uid,
      auth_uid: authUid,
      email: email,
      name: name,
      dob: dob,
      gender: gender || null,
      schoolId: schoolId,
      role: role,
      created_at: new Date(),
    }, { merge: true });

    await userInYearRef.set({
      uid: uid,
      auth_uid: authUid,
      email: email,
      name: name,
      dob: dob,
      gender: gender || null,
      role: role,
      created_at: new Date(),
    });

    const normalizedRole = role.toLowerCase().trim();

    const yearRef = db.collection('schools')
      .doc(schoolId)
      .collection('academic_years')
      .doc(academicYearId);

    if (normalizedRole === 'student') {
      await yearRef.collection('students').doc(uid).set({
        student_id: uid,
        uid: uid,
        auth_uid: authUid,
        email: email,
        name: name,
        dob: dob,
        gender: gender || '',
        role: 'student',
        class: '',
        section: '',
        created_at: new Date(),
      });
    }

    if (normalizedRole === 'teacher' || normalizedRole === 'principal') {
      await yearRef.collection('staff').doc(uid).set({
        staff_id: uid,
        uid: uid,
        auth_uid: authUid,
        email: email,
        name: name,
        dob: dob,
        gender: gender || '',
        role: normalizedRole,
        department: '',
        blood_group: '',
        contact: '',
        address: '',
        joining_date: '',
        created_at: new Date(),
      });
    }

    return res.json({
      success: true,
      message: 'User created successfully',
      uid,
      auth_uid: authUid,
    });

  } catch (err) {
    console.error('Error creating user:', err);
    return res.status(err.code || 500).json({
      error: err.message || 'Failed to create user'
    });
  }
});

// app.post('/create-user', async (req, res) => {
//   const { idToken, schoolId, academicYearId, uid, email, name, dob,gender, role, password } = req.body || {};
//   if (!idToken || !schoolId || !academicYearId || !uid || !email || !name || !dob || !role) {
//     return res.status(400).json({ error: 'Missing required fields' });
//   }
//   try {
//     await verifyAdmin(idToken);
//     const userInYearRef = db.collection('schools').doc(schoolId)
//       .collection('academic_years').doc(academicYearId)
//       .collection('users').doc(uid);
//     const userInYearSnap = await userInYearRef.get();
//     if (userInYearSnap.exists) {
//       return res.status(409).json({ error: 'User ID already exists in this academic year' });
//     }
//     try {
//       await auth.getUserByEmail(email);
//       return res.status(409).json({ error: 'This email is already in use. Please use another email.' });
//     } catch (err) {
//       if (err.code !== 'auth/user-not-found') throw err;
//     }
//     const generatedPassword = password || dob.replace(/\//g, '');
//     const newAuthUser = await auth.createUser({
//       email,
//       password: generatedPassword,
//     });
//     const authUid = newAuthUser.uid;
//     const customClaims = { school: schoolId };
//     if (role === 'principal' || role === 'admin') {
//       customClaims.admin = true;
//     }
//     await auth.setCustomUserClaims(authUid, customClaims);
//     await db.collection('users').doc(authUid).set({
//       uid: uid,
//       auth_uid: authUid,
//       email: email,
//       name: name,
//       dob: dob,
//       gender: gender || null,
//       schoolId: schoolId,
//       role: role,
//       created_at: new Date(),
//     }, { merge: true });
//     await userInYearRef.set({
//       uid: uid,
//       auth_uid: authUid,
//       email: email,
//       name: name,
//       dob: dob,
//       gender: gender || null,
//       role: role,
//       created_at: new Date(),
//     });
//     return res.json({
//       success: true,
//       message: 'User created successfully',
//       uid,
//       auth_uid: authUid,
//     });
//   } catch (err) {
//     console.error('Error creating user:', err);
//     return res.status(err.code || 500).json({ error: err.message || 'Failed to create user' });
//   }
// });

app.post('/update-user', async (req, res) => {
  const { idToken, schoolId, academicYearId, uid, email, name, dob, gender, role } = req.body || {};

  if (!idToken || !schoolId || !academicYearId || !uid) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    await verifyAdmin(idToken);

    const yearRef = db.collection('schools').doc(schoolId)
      .collection('academic_years').doc(academicYearId);

    const userRef = yearRef.collection('users').doc(uid);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      return res.status(404).json({ error: 'User not found' });
    }

    const existing = userSnap.data();
    const authUid = existing.auth_uid;
    const currentDob = existing.dob;

    const updateData = { updated_at: new Date() };

    if (email) updateData.email = email;
    if (name) updateData.name = name;
    if (dob) updateData.dob = dob;
    if (gender) updateData.gender = gender;
    if (role) updateData.role = role;

    // 1️⃣ Update users subcollection
    await userRef.update(updateData);

    // 2️⃣ Update role collections
    if (existing.role === 'student') {
      await yearRef.collection('students').doc(uid).update(updateData).catch(() => {});
    }

    if (existing.role === 'teacher' || existing.role === 'principal') {
      await yearRef.collection('staff').doc(uid).update(updateData).catch(() => {});
    }

    // 3️⃣ Update global users collection
    if (authUid) {
      await db.collection('users').doc(authUid).update(updateData).catch(() => {});

      const authUpdates = {};

      if (email) authUpdates.email = email;

      // ✅ FIX: If DOB changed → update password in Auth
      if (dob && dob !== currentDob) {
        const newPassword = dob.replace(/\//g, '');
        authUpdates.password = newPassword;
      }

      if (Object.keys(authUpdates).length > 0) {
        await auth.updateUser(authUid, authUpdates);
      }
    }

    return res.json({
      success: true,
      message: 'User updated successfully (including password if DOB changed)',
      uid,
    });

  } catch (err) {
    console.error('Error updating user:', err);
    return res.status(err.code || 500).json({
      error: err.message || 'Failed to update user'
    });
  }
});

app.post('/delete-user', async (req, res) => {
  const { idToken, schoolId, academicYearId, uid } = req.body || {};

  if (!idToken || !schoolId || !academicYearId || !uid) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    await verifyAdmin(idToken);

    const yearRef = db.collection('schools').doc(schoolId)
      .collection('academic_years').doc(academicYearId);

    const userRef = yearRef.collection('users').doc(uid);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      return res.status(404).json({ error: 'User not found' });
    }

    const userData = userSnap.data();
    const authUid = userData.auth_uid;
    const role = (userData.role || '').toLowerCase();

    // 1️⃣ Delete from users subcollection
    await userRef.delete();

    // 2️⃣ Delete from role-based collection
    if (role === 'student') {
      await yearRef.collection('students').doc(uid).delete().catch(() => {});
    }

    if (role === 'teacher' || role === 'principal') {
      await yearRef.collection('staff').doc(uid).delete().catch(() => {});
    }

    // 3️⃣ Delete from global users collection
    if (authUid) {
      await db.collection('users').doc(authUid).delete().catch(() => {});
      await auth.deleteUser(authUid).catch(() => {});
    }

    return res.json({ 
      success: true, 
      message: 'User deleted successfully from all collections' 
    });

  } catch (err) {
    console.error('Error deleting user:', err);
    return res.status(err.code || 500).json({ 
      error: err.message || 'Failed to delete user' 
    });
  }
});

app.post('/create-student', async (req, res) => {
  const {
    idToken, schoolId, academicYearId, student_id, email, name, dob, role,
    className, section, gender, blood_group, contact, address, password, ...otherFields
  } = req.body || {};
  if (!idToken || !schoolId || !academicYearId || !student_id || !email || !name || !dob) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  try {
    await verifyAdmin(idToken);
    const studentInYearRef = db.collection('schools').doc(schoolId)
      .collection('academic_years').doc(academicYearId)
      .collection('students').doc(student_id);
    const studentInYearSnap = await studentInYearRef.get();
    if (studentInYearSnap.exists) {
      return res.status(409).json({ error: 'Student ID already exists' });
    }
    try {
      await auth.getUserByEmail(email);
      return res.status(409).json({ error: 'This email is already in use. Please use another email.' });
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
    }
    const generatedPassword = password || dob.replace(/\//g, '');
    const newAuthUser = await auth.createUser({
      email,
      password: generatedPassword,
    });
    const authUid = newAuthUser.uid;
    const customClaims = { school: schoolId };
    await auth.setCustomUserClaims(authUid, customClaims);
    await db.collection('users').doc(authUid).set({
      uid: student_id,
      auth_uid: authUid,
      email,
      name,
      dob,
      schoolId,
      role: role || 'student',
      created_at: new Date(),
    }, { merge: true });
    const userRef = db.collection('schools').doc(schoolId)
      .collection('academic_years').doc(academicYearId)
      .collection('users').doc(student_id);
    await userRef.set({
      uid: student_id,
      student_id,
      auth_uid: authUid,
      email,
      name,
      dob,
      role: role || 'student',
      created_at: new Date(),
    });
    const studentData = {
      student_id,
      uid: student_id,
      auth_uid: authUid,
      email,
      name,
      dob,
      role: role || 'student',
      class: className || '',
      section: section || '',
      gender: gender || '',
      blood_group: blood_group || '',
      contact: contact || '',
      address: address || '',
      created_at: new Date(),
      ...otherFields,
    };
    await studentInYearRef.set(studentData);
    return res.json({
      success: true,
      message: 'Student created successfully',
      student_id,
      auth_uid: authUid,
    });
  } catch (err) {
    console.error('Error creating student:', err);
    return res.status(err.code || 500).json({ error: err.message || 'Failed to create student' });
  }
});

app.post('/create-staff', async (req, res) => {
  const {
    idToken, schoolId, academicYearId, staff_id, email, name, dob, role,
    department, gender, blood_group, contact, address, joining_date, password, ...otherFields
  } = req.body || {};
  if (!idToken || !schoolId || !academicYearId || !staff_id || !email || !name || !dob) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  try {
    await verifyAdmin(idToken);
    const staffInYearRef = db.collection('schools').doc(schoolId)
      .collection('academic_years').doc(academicYearId)
      .collection('staff').doc(staff_id);
    const staffInYearSnap = await staffInYearRef.get();
    if (staffInYearSnap.exists) {
      return res.status(409).json({ error: 'Staff ID already exists' });
    }
    try {
      await auth.getUserByEmail(email);
      return res.status(409).json({ error: 'This email is already in use. Please use another email.' });
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
    }
    const generatedPassword = password || dob.replace(/\//g, '');
    const newAuthUser = await auth.createUser({
      email,
      password: generatedPassword,
    });
    const authUid = newAuthUser.uid;
    const customClaims = { school: schoolId };
    if (role === 'principal') {
      customClaims.admin = true;
    }
    await auth.setCustomUserClaims(authUid, customClaims);
    await db.collection('users').doc(authUid).set({
      uid: staff_id,
      auth_uid: authUid,
      email,
      name,
      dob,
      schoolId,
      role: role || 'teacher',
      created_at: new Date(),
    }, { merge: true });
    const userRef = db.collection('schools').doc(schoolId)
      .collection('academic_years').doc(academicYearId)
      .collection('users').doc(staff_id);
    await userRef.set({
      uid: staff_id,
      staff_id,
      auth_uid: authUid,
      email,
      name,
      dob,
      gender: gender || '',
      role: role || 'teacher',
      created_at: new Date(),
    });
    const staffData = {
      staff_id,
      uid: staff_id,
      auth_uid: authUid,
      email,
      name,
      dob,
      gender: gender || '',
      role: role || 'teacher',
      department: department || '',
      blood_group: blood_group || '',
      contact: contact || '',
      address: address || '',
      joining_date: joining_date || '',
      created_at: new Date(),
      ...otherFields,
    };
    await staffInYearRef.set(staffData);
    return res.json({
      success: true,
      message: 'Staff created successfully',
      staff_id,
      auth_uid: authUid,
    });
  } catch (err) {
    console.error('Error creating staff:', err);
    return res.status(err.code || 500).json({ error: err.message || 'Failed to create staff' });
  }
});

app.post('/bulk-create-users', async (req, res) => {
  const { idToken, schoolId, academicYearId, users } = req.body || {};

  if (!idToken || !schoolId || !academicYearId || !users || !Array.isArray(users)) {
    return res.status(400).json({ error: 'Missing required fields or invalid users array' });
  }

  try {
    await verifyAdmin(idToken);

    const results = {
      success: [],
      failed: [],
    };

    // Helper – normalize date string to DD/MM/YYYY
    const normalizeDOB = (input) => {
      if (!input) return '';
      const str = String(input).trim().replace(/\s+/g, '');
      const parts = str.split(/[-\/]/);
      if (parts.length !== 3) return str;

      let [d, m, y] = parts.map(p => p.trim());
      // Detect YYYY-MM-DD vs DD-MM-YYYY
      if (d.length === 4) [y, m, d] = [d, m, y];

      d = d.padStart(2, '0');
      m = m.padStart(2, '0');
      return `${d}/${m}/${y}`;
    };

    for (const user of users) {
      try {
        let {
          uid,
          email,
          name,
          dob,
          role,
          gender = '',           
          password,
        } = user;

        uid   = (uid   || '').trim().toUpperCase();
        email = (email || '').trim().toLowerCase();
        name  = (name  || '').trim();
        role  = (role  || '').trim().toLowerCase();

        if (!uid || !email || !name || !dob || !role) {
          throw new Error('Missing required fields (uid, email, name, dob, role)');
        }

        if (!['student', 'teacher', 'principal'].includes(role)) {
          throw new Error(`Invalid role: ${role}`);
        }

        dob = normalizeDOB(dob);
        if (!dob) throw new Error('Invalid date of birth format');

        const userRef = db.collection('schools').doc(schoolId)
          .collection('academic_years').doc(academicYearId)
          .collection('users').doc(uid);

        const userSnap = await userRef.get();
        let authUid;

        if (userSnap.exists) {
          const existing = userSnap.data();
          authUid = existing.auth_uid;

          if (!authUid) throw new Error('Existing user missing auth_uid');

          const updateData = { updated_at: new Date() };

          if (email && email !== (existing.email || ''))           updateData.email = email;
          if (name  && name  !== (existing.name  || ''))            updateData.name  = name;
          if (dob   && dob   !== normalizeDOB(existing.dob || '')) updateData.dob   = dob;
          if (role  && role  !== (existing.role  || ''))            updateData.role  = role;
          if (gender !== undefined)                                 updateData.gender = gender.trim();

          if (Object.keys(updateData).length > 1) {
            await userRef.update(updateData);

            if (authUid) {
              const authUpdates = {};
              if (updateData.email) authUpdates.email = updateData.email;
              if (password)         authUpdates.password = password;

              if (Object.keys(authUpdates).length > 0) {
                await auth.updateUser(authUid, authUpdates);
              }
            }

            await db.collection('users').doc(authUid).update(updateData);
          }

          results.success.push({ uid, action: 'updated', auth_uid: authUid });
        } else {
          try {
            await auth.getUserByEmail(email);
            throw new Error('Email already in use');
          } catch (err) {
            if (err.code !== 'auth/user-not-found') throw err;
          }

          const generatedPassword = password || dob.replace(/\//g, '');
          const newAuthUser = await auth.createUser({ email, password: generatedPassword });
          authUid = newAuthUser.uid;

          const customClaims = { school: schoolId };
          if (role === 'principal') customClaims.admin = true;

          await auth.setCustomUserClaims(authUid, customClaims);

          await db.collection('users').doc(authUid).set({
            uid,
            auth_uid: authUid,
            email,
            name,
            dob,
            gender: gender.trim() || null,
            schoolId,
            role,
            created_at: new Date(),
          }, { merge: true });

          await userRef.set({
            uid,
            auth_uid: authUid,
            email,
            name,
            dob,
            gender: gender.trim() || '',
            role,
            created_at: new Date(),
          });

          if (role === 'student') {
            const studentRef = db.collection('schools').doc(schoolId)
              .collection('academic_years').doc(academicYearId)
              .collection('students').doc(uid);

            await studentRef.set({
              student_id: uid,
              uid,
              auth_uid: authUid,
              email,
              name,
              dob,
              gender: gender.trim() || '',
              role: 'student',
              class: '',
              section: '',
              created_at: new Date(),
            });
          } else {
            // teacher or principal
            const staffRef = db.collection('schools').doc(schoolId)
              .collection('academic_years').doc(academicYearId)
              .collection('staff').doc(uid);

            await staffRef.set({
              staff_id: uid,
              uid,
              auth_uid: authUid,
              email,
              name,
              dob,
              gender: gender.trim() || '',
              role,
              department: '',
              created_at: new Date(),
            });
          }

          results.success.push({ uid, action: 'created', auth_uid: authUid });
        }
      } catch (err) {
        results.failed.push({
          uid: user?.uid || 'unknown',
          error: err.message || 'Unknown error'
        });
      }
    }

    res.json({
      success: true,
      results,
      summary: {
        created: results.success.filter(r => r.action === 'created').length,
        updated: results.success.filter(r => r.action === 'updated').length,
        failed:  results.failed.length,
      }
    });

  } catch (err) {
    console.error('Bulk create fatal error:', err);
    res.status(500).json({ error: err.message || 'Bulk operation failed' });
  }
});


app.post('/bulk-create-students', async (req, res) => {
  const { idToken, schoolId, academicYearId, students: studentList } = req.body || {};

  if (!idToken || !schoolId || !academicYearId || !studentList || !Array.isArray(studentList)) {
    return res.status(400).json({ error: 'Missing required fields or invalid students array' });
  }

  try {
    await verifyAdmin(idToken);

    const results = {
      success: [],
      failed: [],
    };

    const normalizeDOB = (input) => {
      if (!input) return '';
      const str = String(input).trim().replace(/\s+/g, '');
      const parts = str.split(/[-\/]/);
      if (parts.length !== 3) return str;
      let [d, m, y] = parts.map(p => p.trim());
      if (d.length === 4) [y, m, d] = [d, m, y];
      d = d.padStart(2, '0');
      m = m.padStart(2, '0');
      return `${d}/${m}/${y}`;
    };

    for (const item of studentList) {
      try {
        let {
          student_id: uid,
          name,
          email,
          dob,
          gender = '',
          password,
          blood_group = '',
          address = '',
          father_name = '',
          father_occupation = '',
          mother_name = '',
          mother_occupation = '',
          family_income = '',
          contact = '',
          class: className = '',
          section = '',
          ...extraFields
        } = item;

        uid = (uid || '').trim().toUpperCase();
        email = (email || '').trim().toLowerCase();
        name = (name || '').trim();

        if (!uid || !email || !name || !dob) {
          throw new Error('Missing required fields (student_id, email, name, dob)');
        }

        dob = normalizeDOB(dob);
        if (!dob) throw new Error('Invalid date of birth format');

        const userRef = db.collection('schools').doc(schoolId)
          .collection('academic_years').doc(academicYearId)
          .collection('users').doc(uid);

        const userSnap = await userRef.get();
        let authUid;

        if (userSnap.exists) {
          const existing = userSnap.data();
          authUid = existing.auth_uid;

          if (!authUid) throw new Error('Existing record missing auth_uid');

          const userUpdate = { updated_at: new Date() };
          if (email && email !== (existing.email || '')) userUpdate.email = email;
          if (name  && name  !== (existing.name  || ''))  userUpdate.name  = name;
          if (dob   && dob   !== normalizeDOB(existing.dob || '')) userUpdate.dob = dob;
          if (gender) userUpdate.gender = gender.trim();

          if (Object.keys(userUpdate).length > 1) {
            await userRef.update(userUpdate);

            if (authUid) {
              const authUpdates = {};
              if (userUpdate.email) authUpdates.email = userUpdate.email;
              if (password) authUpdates.password = password;
              if (Object.keys(authUpdates).length > 0) {
                await auth.updateUser(authUid, authUpdates);
              }
            }

            await db.collection('users').doc(authUid).update(userUpdate);
          }

          results.success.push({ uid, action: 'updated', auth_uid: authUid });
        } else {
          try {
            await auth.getUserByEmail(email);
            throw new Error('Email already in use');
          } catch (err) {
            if (err.code !== 'auth/user-not-found') throw err;
          }

          const generatedPassword = password || dob.replace(/\//g, '');
          const newAuthUser = await auth.createUser({ email, password: generatedPassword });
          authUid = newAuthUser.uid;

          const customClaims = { school: schoolId };
          await auth.setCustomUserClaims(authUid, customClaims);

          await db.collection('users').doc(authUid).set({
            uid,
            auth_uid: authUid,
            email,
            name,
            dob,
            gender: gender.trim() || null,
            schoolId,
            role: 'student',
            created_at: new Date(),
          }, { merge: true });

          await userRef.set({
            uid,
            student_id: uid,
            auth_uid: authUid,
            email,
            name,
            dob,
            gender: gender.trim() || '',
            role: 'student',
            class: className,
            section,
            contact: contact || null,
            created_at: new Date(),
          });

          results.success.push({ uid, action: 'created', auth_uid: authUid });
        }

        const studentRef = db.collection('schools').doc(schoolId)
          .collection('academic_years').doc(academicYearId)
          .collection('students').doc(uid);

        const studentData = {
          student_id: uid,
          uid,
          auth_uid: authUid,
          email,
          name,
          dob,
          gender: gender.trim() || '',
          blood_group: blood_group.trim() || '',
          address: address.trim() || '',
          father_name: father_name.trim() || '',
          father_occupation: father_occupation.trim() || '',
          mother_name: mother_name.trim() || '',
          mother_occupation: mother_occupation.trim() || '',
          family_income: family_income.trim() || '',
          contact: contact.trim() || '',
          class: className,
          section,
          ...extraFields,
          updated_at: new Date(),
        };

        if (userSnap.exists) {
          await studentRef.update(studentData);
        } else {
          studentData.created_at = new Date();
          await studentRef.set(studentData);
        }

      } catch (err) {
        results.failed.push({
          uid: item?.student_id || item?.uid || 'unknown',
          error: err.message || 'Unknown error'
        });
      }
    }

    res.json({
      success: true,
      results,
      summary: {
        created: results.success.filter(r => r.action === 'created').length,
        updated: results.success.filter(r => r.action === 'updated').length,
        failed: results.failed.length,
      }
    });

  } catch (err) {
    console.error('Bulk students fatal error:', err);
    res.status(500).json({ error: err.message || 'Bulk students operation failed' });
  }
});

app.post('/bulk-create-staff', async (req, res) => {
  const { idToken, schoolId, academicYearId, staff: staffList } = req.body || {};

  if (!idToken || !schoolId || !academicYearId || !staffList || !Array.isArray(staffList)) {
    return res.status(400).json({ error: 'Missing required fields or invalid staff array' });
  }

  try {
    await verifyAdmin(idToken);

    const results = {
      success: [],
      failed: [],
    };

    const normalizeDOB = (input) => {
      if (!input) return '';
      const str = String(input).trim().replace(/\s+/g, '');
      const parts = str.split(/[-\/]/);
      if (parts.length !== 3) return str;
      let [d, m, y] = parts.map(p => p.trim());
      if (d.length === 4) [y, m, d] = [d, m, y];
      d = d.padStart(2, '0');
      m = m.padStart(2, '0');
      return `${d}/${m}/${y}`;
    };

    const normalizeJoiningDate = (input) => {
  if (!input) return '';
  const str = String(input).trim();
  const parts = str.split(/[-\/]/);
  if (parts.length !== 3) return str;
  let [p1, p2, p3] = parts.map(p => p.trim());
  if (p1.length === 4) {
    // YYYY-MM-DD → keep as is
    return `${p1}-${p2.padStart(2, '0')}-${p3.padStart(2, '0')}`;
  } else {
    // DD/MM/YYYY → YYYY-MM-DD
    return `${p3}-${p2.padStart(2, '0')}-${p1.padStart(2, '0')}`;
  }
};

    for (const item of staffList) {
      try {
        let {
          staff_id,
          name,
          email,
          dob,
          gender = '',
          password,
          department = '',
          blood_group = '',
          contact = '',
          address = '',
          joining_date = '',
          role = 'teacher',
          ...extraFields
        } = item;

        staff_id = (staff_id || '').trim().toUpperCase();
        email    = (email    || '').trim().toLowerCase();
        name     = (name     || '').trim();
        role     = (role     || 'teacher').trim().toLowerCase();

        if (!staff_id || !email || !name || !dob) {
          throw new Error('Missing required fields (staff_id, email, name, dob)');
        }

        if (!['teacher', 'principal'].includes(role)) {
          throw new Error(`Invalid role: ${role}. Must be "teacher" or "principal"`);
        }

        dob = normalizeDOB(dob);
        if (!dob) throw new Error('Invalid date of birth format');

        // ── CHECK IF ALREADY EXISTS (users subcollection) ──────────────────
        const userRef = db.collection('schools').doc(schoolId)
          .collection('academic_years').doc(academicYearId)
          .collection('users').doc(staff_id);

        const userSnap = await userRef.get();
        let authUid;

        if (userSnap.exists) {
          // ── UPDATE PATH ─────────────────────────────────────────────────
          const existing = userSnap.data();
          authUid = existing.auth_uid;

          if (!authUid) throw new Error('Existing record missing auth_uid');

          const userUpdate = { updated_at: new Date() };
          if (email  && email  !== (existing.email  || '')) userUpdate.email  = email;
          if (name   && name   !== (existing.name   || '')) userUpdate.name   = name;
          if (dob    && dob    !== normalizeDOB(existing.dob || '')) userUpdate.dob = dob;
          if (role   && role   !== (existing.role   || '')) userUpdate.role   = role;
          if (gender !== undefined) userUpdate.gender = gender.trim();

          if (Object.keys(userUpdate).length > 1) {
            await userRef.update(userUpdate);

            const authUpdates = {};
            if (userUpdate.email) authUpdates.email = userUpdate.email;
            if (password)         authUpdates.password = password;
            if (Object.keys(authUpdates).length > 0) {
              await auth.updateUser(authUid, authUpdates);
            }

            await db.collection('users').doc(authUid).update(userUpdate);
          }

          results.success.push({ staff_id, action: 'updated', auth_uid: authUid });

        } else {
          // ── CREATE PATH ─────────────────────────────────────────────────
          try {
            await auth.getUserByEmail(email);
            throw new Error('Email already in use');
          } catch (err) {
            if (err.code !== 'auth/user-not-found') throw err;
          }

          const generatedPassword = password || dob.replace(/\//g, '');
          const newAuthUser = await auth.createUser({ email, password: generatedPassword });
          authUid = newAuthUser.uid;

          const customClaims = { school: schoolId };
          if (role === 'principal') customClaims.admin = true;
          await auth.setCustomUserClaims(authUid, customClaims);

          // Global users collection
          await db.collection('users').doc(authUid).set({
            uid: staff_id,
            auth_uid: authUid,
            email,
            name,
            dob,
            gender: gender.trim() || null,
            schoolId,
            role,
            created_at: new Date(),
          }, { merge: true });

          // Academic year → users subcollection
          await userRef.set({
            uid: staff_id,
            staff_id,
            auth_uid: authUid,
            email,
            name,
            dob,
            gender: gender.trim() || '',
            role,
            created_at: new Date(),
          });

          results.success.push({ staff_id, action: 'created', auth_uid: authUid });
        }

        // ── ALWAYS UPSERT STAFF SUBCOLLECTION (create or update) ──────────
        const staffRef = db.collection('schools').doc(schoolId)
          .collection('academic_years').doc(academicYearId)
          .collection('staff').doc(staff_id);

        const staffData = {
          staff_id,
          uid: staff_id,
          auth_uid: authUid,
          email,
          name,
          dob,
          gender: gender.trim() || '',
          role,
          department: department.trim() || '',
          blood_group: blood_group.trim() || '',
          contact: contact.trim() || '',
          address: address.trim() || '',
          joining_date: normalizeJoiningDate(joining_date) || '',
          ...extraFields,
          updated_at: new Date(),
        };

        if (userSnap.exists) {
          await staffRef.update(staffData);
        } else {
          staffData.created_at = new Date();
          await staffRef.set(staffData);
        }

      } catch (err) {
        results.failed.push({
          staff_id: item?.staff_id || 'unknown',
          error: err.message || 'Unknown error',
        });
      }
    }

    res.json({
      success: true,
      results,
      summary: {
        created: results.success.filter(r => r.action === 'created').length,
        updated: results.success.filter(r => r.action === 'updated').length,
        failed:  results.failed.length,
      },
    });

  } catch (err) {
    console.error('Bulk staff fatal error:', err);
    res.status(500).json({ error: err.message || 'Bulk staff operation failed' });
  }
});

app.post('/promote-admission-to-student', async (req, res) => {
  const {
    idToken,
    schoolId,
    academicYearId,
    studentId,
    tempId,
    name,
    email,
    dob,
    gender,
    blood_group,
    address,
    contact,
    father_name,
    father_occupation,
    mother_name,
    mother_occupation,
    family_income,
    class: className,
    section,
    class_teacher_name = '',
  } = req.body || {};

  if (!idToken || !schoolId || !academicYearId || !studentId || !name || !email || !dob || !className || !section) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    await verifyAdmin(idToken);

    const normalizedStudentId = studentId.trim().toUpperCase();

    const normalizeDOB = (input) => {
      const str = String(input).trim().replace(/\s+/g, '');
      const parts = str.split(/[-\/]/);
      if (parts.length !== 3) return str;

      let [a, b, c] = parts;

      if (a.length === 4) {
        return `${c.padStart(2, '0')}/${b.padStart(2, '0')}/${a}`;
      }

      return `${a.padStart(2, '0')}/${b.padStart(2, '0')}/${c}`;
    };

    const normalizedDob = normalizeDOB(dob);
    const generatedPassword = normalizedDob.replace(/\//g, '');

    const studentRef = db.collection('schools').doc(schoolId)
      .collection('academic_years').doc(academicYearId)
      .collection('students').doc(normalizedStudentId);

    if ((await studentRef.get()).exists) {
      return res.status(409).json({ error: 'Student ID already exists' });
    }

    try {
      await auth.getUserByEmail(email);
      return res.status(409).json({ error: 'Email already in use' });
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
    }

    const newAuthUser = await auth.createUser({
      email,
      password: generatedPassword,
    });

    const authUid = newAuthUser.uid;

    await auth.setCustomUserClaims(authUid, { school: schoolId });

    await db.collection('users').doc(authUid).set({
      uid: normalizedStudentId,
      auth_uid: authUid,
      email: email.trim(),
      name: name.trim(),
      dob: normalizedDob,
      gender: gender || null,
      schoolId,
      role: 'student',
      created_at: new Date(),
    }, { merge: true });

    await db.collection('schools').doc(schoolId)
      .collection('academic_years').doc(academicYearId)
      .collection('users').doc(normalizedStudentId).set({
        uid: normalizedStudentId,
        student_id: normalizedStudentId,
        auth_uid: authUid,
        email: email.trim(),
        name: name.trim(),
        dob: normalizedDob,
        gender: gender || '',
        role: 'student',
        class: className.trim(),
        section: section.trim(),
        created_at: new Date(),
      });

    await db.collection('schools').doc(schoolId)
      .collection('academic_years').doc(academicYearId)
      .collection('students').doc(normalizedStudentId).set({
        student_id: normalizedStudentId,
        uid: normalizedStudentId,
        auth_uid: authUid,
        email: email.trim(),
        name: name.trim(),
        dob: normalizedDob,
        gender: gender || '',
        blood_group: blood_group || '',
        address: address || '',
        contact: contact || '',
        father_name: father_name || '',
        father_occupation: father_occupation || '',
        mother_name: mother_name || '',
        mother_occupation: mother_occupation || '',
        family_income: family_income || '',
        class: className.trim(),
        section: section.trim(),
        class_teacher_name: class_teacher_name.trim(),
        created_at: new Date(),
      });

    return res.json({
      success: true,
      message: 'Student promoted successfully',
      studentId: normalizedStudentId,
      authUid,
      generatedPassword,
    });

  } catch (err) {
    console.error('Promotion error:', err);
    return res.status(err.code || 500).json({ error: err.message || 'Promotion failed' });
  }
});


app.get('/', (req, res) => {
  res.send('<h1>SERVER RUNNING</h1>');
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`ADMIN SERVER RUNNING → http://localhost:${PORT}`);
});