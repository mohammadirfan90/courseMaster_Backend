const Enrollment = require("../models/Enrollment");
const Course = require("../models/Course");
const httpError = require("../utils/httpError");

const COURSE_FIELDS = "title instructorName price category tags";

const enrollCourse = async (studentId, courseId, batchId = null) => {
  const course = await Course.findById(courseId);
  if (!course) throw new Error("Course not found");

  // Check if already enrolled
  let enrollment = await Enrollment.findOne({
    student: studentId,
    course: courseId,
  });

  if (enrollment) {
    throw new Error("Already enrolled in this course");
  }

  if (batchId && !course.batches.some((b) => String(b._id) === String(batchId))) {
    throw new Error("Selected batch does not belong to this course");
  }

  // Create new enrollment
  enrollment = await Enrollment.create({
    student: studentId,
    course: courseId,
    batchId,
    progress: { completedLessons: [], percent: 0 },
  });

  return enrollment.populate("course", COURSE_FIELDS);
};

const getMyEnrollments = async (studentId) => {
  return Enrollment.find({ student: studentId })
    .populate("course", COURSE_FIELDS)
    .sort({ createdAt: -1 });
};

const completeLesson = async (studentId, enrollId, lessonId) => {
  // scoped to the student so nobody can change someone else's progress
  const enrollment = await Enrollment.findOne({ _id: enrollId, student: studentId });
  if (!enrollment) throw httpError(404, "Enrollment not found");

  const course = await Course.findById(enrollment.course);
  if (!course) throw httpError(404, "Course not found");

  const lessonIds = course.syllabus.flatMap((mod) =>
    mod.lessons.map((lesson) => String(lesson._id))
  );
  if (!lessonIds.includes(String(lessonId))) {
    throw new Error("Lesson does not belong to this course");
  }

  // avoid duplicates
  const alreadyDone = enrollment.progress.completedLessons
    .map(String)
    .includes(String(lessonId));

  if (!alreadyDone) {
    enrollment.progress.completedLessons.push(lessonId);
  }

  // only count lessons that still exist, so percent can never exceed 100
  const completedIds = enrollment.progress.completedLessons.map(String);
  const completed = lessonIds.filter((id) => completedIds.includes(id)).length;
  enrollment.progress.percent = Math.round((completed / lessonIds.length) * 100);

  await enrollment.save();
  return enrollment.populate("course", COURSE_FIELDS);
};

module.exports = { enrollCourse, getMyEnrollments, completeLesson };
