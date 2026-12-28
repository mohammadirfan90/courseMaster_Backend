// service to handle course-related operations

const { isValidObjectId } = require("mongoose");
const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const httpError = require("../utils/httpError");

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Admins see everything. Enrolled students see lesson content without the quiz
// answer key. Everyone else only sees the course outline.
const toVisibleCourse = (course, { isAdmin, isEnrolled }) => {
  const data = course.toObject();
  if (isAdmin) return data;

  for (const mod of data.syllabus || []) {
    mod.lessons = (mod.lessons || []).map((lesson) => {
      if (!isEnrolled) return { _id: lesson._id, title: lesson.title };
      return {
        ...lesson,
        quiz: (lesson.quiz || []).map(({ correctIndex, ...question }) => question),
      };
    });
  }
  return data;
};

const getCourses = async (query, user) => {
  const {
    page = 1,
    limit = 8,
    search = "",
    sort = "",
    category,
    tags,
  } = query;

  // Validate and sanitize pagination parameters
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 8)); // Max 100 items per page

  const filter = {};

  if (search && typeof search === "string") {
    const pattern = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ title: pattern }, { instructorName: pattern }];
  }

  if (category && typeof category === "string") {
    filter.category = new RegExp(escapeRegex(category.trim()), "i");
  }

  if (tags && typeof tags === "string") {
    const tagArray = tags.split(",").map(t => t.trim()).filter(t => t); // "mern,react"
    if (tagArray.length > 0) {
      filter.tags = { $in: tagArray.map((t) => new RegExp(`^${escapeRegex(t)}$`, "i")) };
    }
  }

  let sortObj = {};
  if (sort === "price_asc") sortObj.price = 1;
  if (sort === "price_desc") sortObj.price = -1;

  const skip = (pageNum - 1) * limitNum;

  const [courses, total] = await Promise.all([
    Course.find(filter)
      .sort(sortObj)
      .skip(skip)
      .limit(limitNum),
    Course.countDocuments(filter),
  ]);

  const isAdmin = user?.role === "admin";

  return {
    courses: courses.map((course) => toVisibleCourse(course, { isAdmin })),
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum),
  };
};

const getCourseById = async (id, user) => {
  const course = isValidObjectId(id) && (await Course.findById(id));
  if (!course) throw httpError(404, "Course not found");

  const isAdmin = user?.role === "admin";
  const isEnrolled =
    !!user && !isAdmin && !!(await Enrollment.exists({ student: user.id, course: id }));
  return toVisibleCourse(course, { isAdmin, isEnrolled });
};

module.exports = { getCourses, getCourseById };
