import { connectToDatabase } from "@/lib/db";

import { serializeDocument } from "@/lib/utils";
import TravelPost from "@/models/TravelPost";

type TravelPostFilters = {
  destination?: string;
  city?: string;
  date?: string;
  gender?: string;
  userId?: string;
  view?: string;
  limit?: number;
  page?: number;
  pageSize?: number;
};

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildTravelPostQuery(filters: TravelPostFilters = {}) {
  const query: Record<string, unknown> = {};

  if (filters.destination?.trim()) {
    query.destination = { $regex: escapeRegExp(filters.destination.trim()), $options: "i" };
  }

  if (filters.city?.trim()) {
    query.city = { $regex: escapeRegExp(filters.city.trim()), $options: "i" };
  }

  if (filters.date) {
    const start = new Date(filters.date);

    if (!Number.isNaN(start.getTime())) {
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 1);
      query.date = { $gte: start, $lt: end };
    }
  }

  if (filters.gender === "male" || filters.gender === "female") {
    query.gender = filters.gender;
  }

  if (filters.userId && filters.view === "mine") query.userId = filters.userId;
  if (filters.userId && filters.view === "requests")
    query.$or = [
      { "pending.id": filters.userId },
      { accepted: filters.userId },
      { declined: filters.userId },
    ];
  return query;
}

function normalizeTravelPosts(posts: any[], filters: TravelPostFilters) {
  return serializeDocument(
    posts.map((post: any) => ({
      ...post,
      interestedUserIds: undefined,
      accepted: undefined,
      declined: undefined,
      pending: undefined,
      phoneNumber:
        filters.userId &&
        (String(post.userId?._id) === filters.userId || post.accepted?.includes(filters.userId))
          ? post.phoneNumber
          : "",
      trip: {
        seats: post.seats,
        left: (post.seats || 0) - (post.accepted?.length || 0),
        duration: post.duration,
        budget: post.budget,
        transport: post.transport,
        kind: post.tripType,
        owner: !!filters.userId && String(post.userId?._id) === filters.userId,
        requests: filters.userId && String(post.userId?._id) === filters.userId ? post.pending || [] : [],
        state: post.accepted?.includes(filters.userId)
          ? "accepted"
          : post.declined?.includes(filters.userId)
            ? "declined"
            : post.pending?.some((r: any) => r.id === filters.userId)
              ? "pending"
              : "",
      },
      interestedCount: Array.isArray(post.interestedUserIds) ? post.interestedUserIds.length : 0,
      profileCompleteness: getTravelPostProfileCompleteness(post),
      hasVerifiedAccount: Boolean(
        post.userId?.sellerVerificationStatus === "verified" || post.userId?.verified,
      ),
      hasPhoneContact: Boolean(String(post.phoneNumber || "").trim()),
      isInterested: filters.userId
        ? Array.isArray(post.interestedUserIds) &&
          post.interestedUserIds.some((id: any) => String(id) === filters.userId)
        : false,
    })),
  );
}

function getTravelPostProfileCompleteness(post: any) {
  const checklist = [
    Boolean(String(post.destination || "").trim()),
    Boolean(String(post.city || "").trim()),
    Boolean(post.date),
    Boolean(String(post.phoneNumber || "").trim()),
    Boolean(String(post.description || "").trim() && String(post.description || "").trim().length >= 20),
    Boolean(String(post.profileImage || "").trim()),
    Boolean(String(post.coverImage || "").trim()),
  ];

  const completed = checklist.filter(Boolean).length;
  return Math.round((completed / checklist.length) * 100);
}

export async function getTravelPosts(filters: TravelPostFilters = {}) {
  await connectToDatabase();
  const query = buildTravelPostQuery(filters);
  const postsQuery = TravelPost.find(query)
    .select(
      "seats duration budget transport tripType pending accepted declined destination city date description phoneNumber gender profileImage coverImage interestedUserIds userId createdAt",
    )
    .populate("userId", "name avatar sellerVerificationStatus verified")
    .sort({ createdAt: -1 });

  if (typeof filters.limit === "number" && filters.limit > 0) {
    postsQuery.limit(filters.limit);
  }

  const posts = await postsQuery.lean();
  return normalizeTravelPosts(posts, filters);
}

export async function getTravelPostsPage(filters: TravelPostFilters = {}) {
  await connectToDatabase();

  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = Math.min(24, Math.max(1, Number(filters.pageSize) || Number(filters.limit) || 12));
  const query = buildTravelPostQuery(filters);

  const loadPage = async () => {
    const [posts, total] = await Promise.all([
      TravelPost.find(query)
        .select(
          "seats duration budget transport tripType pending accepted declined destination city date description phoneNumber gender profileImage coverImage interestedUserIds userId createdAt",
        )
        .populate("userId", "name avatar sellerVerificationStatus verified")
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      TravelPost.countDocuments(query),
    ]);

    return {
      posts: normalizeTravelPosts(posts, filters),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        hasNextPage: page * pageSize < total,
        hasPreviousPage: page > 1,
      },
    };
  };

  return loadPage();
}
