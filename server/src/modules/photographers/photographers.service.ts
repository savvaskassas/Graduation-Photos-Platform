import prisma from '../../lib/prisma';

interface GetPhotographersParams {
  search?: string;
  city?: string;
  page?: number;
  limit?: number;
}

interface GetPhotographerEventsParams {
  photographerId: string;
  search?: string;
  university?: string;
  department?: string;
  location?: string;
  year?: number;
  page?: number;
  limit?: number;
}

export class PhotographersService {
  /**
   * Get all photographers with optional search and pagination
   */
  async getPhotographers(params: GetPhotographersParams) {
    const { search, city, page = 1, limit = 20 } = params;
    const skip = (page - 1) * limit;

    const where: any = {
      role: 'photographer',
    };

    // Search by fullName, displayName, or studioName
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { displayName: { contains: search, mode: 'insensitive' } },
        { studioName: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Filter by city
    if (city) {
      where.city = { contains: city, mode: 'insensitive' };
    }

    const [photographers, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          fullName: true,
          displayName: true,
          studioName: true,
          profileImageUrl: true,
          bio: true,
          city: true,
          createdAt: true,
          _count: {
            select: {
              events: true,
            },
          },
        },
        skip,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      photographers: photographers.map((p) => ({
        id: p.id,
        fullName: p.fullName,
        displayName: p.displayName || p.fullName,
        studioName: p.studioName,
        avatarUrl: p.profileImageUrl,
        bio: p.bio,
        city: p.city,
        totalEvents: p._count.events,
        createdAt: p.createdAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get photographer by ID
   */
  async getPhotographerById(photographerId: string) {
    const photographer = await prisma.user.findUnique({
      where: {
        id: photographerId,
        role: 'photographer',
      },
      select: {
        id: true,
        fullName: true,
        displayName: true,
        studioName: true,
        profileImageUrl: true,
        bio: true,
        city: true,
        createdAt: true,
        _count: {
          select: {
            events: true,
          },
        },
      },
    });

    if (!photographer) {
      return null;
    }

    return {
      id: photographer.id,
      fullName: photographer.fullName,
      displayName: photographer.displayName || photographer.fullName,
      studioName: photographer.studioName,
      avatarUrl: photographer.profileImageUrl,
      bio: photographer.bio,
      city: photographer.city,
      totalEvents: photographer._count.events,
      createdAt: photographer.createdAt,
    };
  }

  /**
   * Get events for a specific photographer with filtering
   */
  async getPhotographerEvents(params: GetPhotographerEventsParams) {
    const {
      photographerId,
      search,
      university,
      department,
      year,
      page = 1,
      limit = 20,
    } = params;
    const skip = (page - 1) * limit;

    // Verify photographer exists
    const photographerExists = await prisma.user.findFirst({
      where: {
        id: photographerId,
        role: 'photographer',
      },
    });

    if (!photographerExists) {
      return null;
    }

    const where: any = {
      photographerId,
    };

    // Text search across title, university, department, location
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { university: { contains: search, mode: 'insensitive' } },
        { department: { contains: search, mode: 'insensitive' } },
        { location: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Filter by university
    if (university) {
      where.university = { contains: university, mode: 'insensitive' };
    }

    // Filter by department
    if (department) {
      where.department = { contains: department, mode: 'insensitive' };
    }

    // Filter by location
    if (params.location) {
      where.location = { contains: params.location, mode: 'insensitive' };
    }

    // Filter by year
    if (year) {
      where.date = {
        gte: new Date(`${year}-01-01`),
        lt: new Date(`${year + 1}-01-01`),
      };
    }

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        select: {
          id: true,
          title: true,
          university: true,
          department: true,
          date: true,
          location: true,
          description: true,
          coverImageUrl: true,
          createdAt: true,
          _count: {
            select: {
              photos: {
                where: { processingStatus: 'PROCESSED' },
              },
            },
          },
        },
        skip,
        take: limit,
        orderBy: {
          date: 'desc',
        },
      }),
      prisma.event.count({ where }),
    ]);

    return {
      events: events.map((e) => ({
        id: e.id,
        title: e.title,
        university: e.university,
        department: e.department,
        date: e.date,
        location: e.location,
        description: e.description,
        coverImageUrl: e.coverImageUrl,
        photoCount: e._count.photos,
        createdAt: e.createdAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export const photographersService = new PhotographersService();
