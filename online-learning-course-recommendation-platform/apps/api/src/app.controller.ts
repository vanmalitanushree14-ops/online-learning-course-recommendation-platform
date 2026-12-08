import { Controller, Get, Post, Patch, Delete, Body, Param, Query, Headers, UnauthorizedException, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';

const secret = () => process.env.JWT_SECRET || 'dev-only-change-me';
@Controller()
export class AppController {
  constructor(private db: PrismaService) {}
  private async user(auth?: string) {
    if (!auth?.startsWith('Bearer ')) throw new UnauthorizedException('Please log in');
    try {
      const payload: any = jwt.verify(auth.slice(7), secret());
      const user = await this.db.user.findUnique({ where: { id: payload.sub } });
      if (!user) throw new Error();
      return user;
    } catch { throw new UnauthorizedException('Invalid or expired token'); }
  }

  @Get('health') health() { return { status: 'ok', service: 'LMS API' }; }

  @Post('auth/register') async register(@Body() b: any) {
    if (!b.email || !b.password || b.password.length < 8) throw new BadRequestException('Email and password (8+ characters) are required');
    if (!/^[^@]+@[^@]+\.[^@]+$/.test(b.email)) throw new BadRequestException('Enter a valid email');
    const exists = await this.db.user.findUnique({ where: { email: b.email } });
    if (exists) throw new BadRequestException('Email already registered');
    const role = b.role === 'INSTRUCTOR' ? 'INSTRUCTOR' : 'STUDENT';
    const user = await this.db.user.create({ data: { email: b.email, name: b.name || '', password: await bcrypt.hash(b.password, 10), role } });
    return this.token(user);
  }
  @Post('auth/login') async login(@Body() b: any) {
    const user = await this.db.user.findUnique({ where: { email: b.email || '' } });
    if (!user || !(await bcrypt.compare(b.password || '', user.password))) throw new UnauthorizedException('Incorrect email or password');
    return this.token(user);
  }
  private token(user: any) {
    return { token: jwt.sign({ sub: user.id, role: user.role }, secret(), { expiresIn: '7d' }), user: { id: user.id, email: user.email, name: user.name, role: user.role } };
  }
  @Get('auth/me') async me(@Headers('authorization') a: string) { const u = await this.user(a); return { id: u.id, email: u.email, name: u.name, role: u.role }; }

  @Get('courses') async courses(@Query('q') q?: string, @Query('level') level?: string, @Query('skill') skill?: string) {
    return this.db.course.findMany({ where: { AND: [
      q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }, { tags: { has: q.toLowerCase() } }] } : {},
      level ? { level: level as any } : {},
      skill ? { skills: { some: { skill: { name: { contains: skill, mode: 'insensitive' } } } } } : {}
    ] }, include: { author: { select: { name: true } }, skills: { include: { skill: true } }, _count: { select: { enrollments: true, ratings: true } } }, orderBy: { createdAt: 'desc' } });
  }
  @Get('courses/:id') async course(@Param('id') id: string) {
    const c = await this.db.course.findUnique({ where: { id }, include: { lessons: { orderBy: { order: 'asc' } }, skills: { include: { skill: true } }, quizzes: true, ratings: { include: { user: { select: { name: true } } } }, author: { select: { name: true } } } });
    if (!c) throw new NotFoundException('Course not found'); return c;
  }
  @Post('courses') async createCourse(@Headers('authorization') a: string, @Body() b: any) {
    const u = await this.user(a); if (!['INSTRUCTOR','ADMIN'].includes(u.role)) throw new UnauthorizedException('Instructor role required');
    return this.db.course.create({ data: { title: b.title, subtitle: b.subtitle, description: b.description, level: b.level || 'BEGINNER', tags: b.tags || [], thumbnail: b.thumbnail, authorId: u.id, lessons: { create: (b.lessons || []).map((l: any, i: number) => ({ title: l.title, content: l.content || '', videoUrl: l.videoUrl, order: i + 1, durationSec: l.durationSec || 300 })) } });
  }
  @Post('enrollments/:courseId') async enroll(@Headers('authorization') a: string, @Param('courseId') courseId: string) {
    const u = await this.user(a);
    const e = await this.db.enrollment.upsert({ where: { userId_courseId: { userId: u.id, courseId } }, update: { status: 'ACTIVE' }, create: { userId: u.id, courseId }, include: { course: true } });
    await this.db.interaction.create({ data: { userId: u.id, courseId, event: 'enroll' } }); return e;
  }
  @Get('enrollments/me') async myEnrollments(@Headers('authorization') a: string) {
    const u = await this.user(a);
    return this.db.enrollment.findMany({ where: { userId: u.id }, include: { course: { include: { lessons: true } }, progress: true }, orderBy: { startedAt: 'desc' } });
  }
  @Post('progress/:enrollmentId/:lessonId') async progress(@Headers('authorization') a: string, @Param('enrollmentId') enrollmentId: string, @Param('lessonId') lessonId: string, @Body() b: any) {
    const u = await this.user(a);
    const e = await this.db.enrollment.findFirst({ where: { id: enrollmentId, userId: u.id } });
    if (!e) throw new NotFoundException('Enrollment not found');
    const p = await this.db.progress.upsert({ where: { enrollmentId_lessonId: { enrollmentId, lessonId } }, update: { completed: !!b.completed, secondsWatched: b.secondsWatched || 0 }, create: { enrollmentId, lessonId, completed: !!b.completed, secondsWatched: b.secondsWatched || 0 } });
    if (b.completed) await this.db.interaction.create({ data: { userId: u.id, courseId: e.courseId, event: 'finish_lesson' } });
    const total = await this.db.lesson.count({ where: { courseId: e.courseId } });
    const done = await this.db.progress.count({ where: { enrollmentId, completed: true } });
    if (total > 0 && done >= total) await this.db.enrollment.update({ where: { id: enrollmentId }, data: { status: 'COMPLETED', completedAt: new Date() } });
    return { progress: p, completedLessons: done, totalLessons: total };
  }
  @Post('wishlist/:courseId') async wishlist(@Headers('authorization') a: string, @Param('courseId') courseId: string) {
    const u = await this.user(a);
    const found = await this.db.wishlist.findUnique({ where: { userId_courseId: { userId: u.id, courseId } } });
    if (found) { await this.db.wishlist.delete({ where: { id: found.id } }); return { saved: false }; }
    await this.db.wishlist.create({ data: { userId: u.id, courseId } }); await this.db.interaction.create({ data: { userId: u.id, courseId, event: 'wishlist' } }); return { saved: true };
  }
  @Get('wishlist/me') async myWishlist(@Headers('authorization') a: string) {
    const u = await this.user(a); return this.db.wishlist.findMany({ where: { userId: u.id }, include: { course: true } });
  }
  @Post('ratings/:courseId') async rate(@Headers('authorization') a: string, @Param('courseId') courseId: string, @Body() b: any) {
    const u = await this.user(a); const stars = Number(b.stars);
    if (stars < 1 || stars > 5) throw new BadRequestException('Stars must be from 1 to 5');
    const r = await this.db.rating.upsert({ where: { userId_courseId: { userId: u.id, courseId } }, update: { stars, comment: b.comment }, create: { userId: u.id, courseId, stars, comment: b.comment } });
    await this.db.interaction.create({ data: { userId: u.id, courseId, event: 'rate' } }); return r;
  }
  @Get('quizzes/course/:courseId') async quizzes(@Param('courseId') courseId: string) { return this.db.quiz.findMany({ where: { courseId }, select: { id: true, courseId: true, title: true, items: true, passPct: true } }); }
  @Post('quizzes/:quizId/submit') async submitQuiz(@Headers('authorization') a: string, @Param('quizId') quizId: string, @Body() b: any) {
    const u = await this.user(a); const quiz = await this.db.quiz.findUnique({ where: { id: quizId } });
    if (!quiz) throw new NotFoundException('Quiz not found');
    const items: any[] = quiz.items as any[]; const answers: number[] = b.answers || [];
    const correct = items.reduce((n, item, i) => n + (answers[i] === item.answerIndex ? 1 : 0), 0);
    const scorePct = Math.round(correct / Math.max(items.length, 1) * 100); const passed = scorePct >= quiz.passPct;
    const attempt = await this.db.quizAttempt.create({ data: { quizId, userId: u.id, scorePct, passed } });
    return { attempt, correct, total: items.length, passed, passPct: quiz.passPct };
  }
  @Get('recommendations/user') async userRecs(@Headers('authorization') a: string) {
    const u = await this.user(a); return this.reco(`/recommend/user?user_id=${u.id}`);
  }
  @Get('recommendations/similar/:courseId') async similar(@Param('courseId') id: string) { return this.reco(`/recommend/similar?course_id=${id}`); }
  @Post('recommendations/skill-gap') async skillGap(@Body() b: any) {
    const r = await fetch(`${process.env.RECO_URL || 'http://localhost:8000'}/recommend/skillgap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
    if (!r.ok) throw new BadRequestException('Recommendation service unavailable'); return r.json();
  }
  private async reco(path: string) {
    try { const r = await fetch(`${process.env.RECO_URL || 'http://localhost:8000'}${path}`); if (r.ok) return r.json(); } catch {}
    return { items: [] };
  }
  @Post('interactions') async interaction(@Headers('authorization') a: string, @Body() b: any) {
    const u = await this.user(a); return this.db.interaction.create({ data: { userId: u.id, courseId: b.courseId, event: b.event || 'view', meta: b.meta } });
  }
  @Get('analytics/overview') async analytics() {
    const [courses, users, enrollments, completed, ratings, attempts] = await Promise.all([
      this.db.course.count(), this.db.user.count(), this.db.enrollment.count(), this.db.enrollment.count({ where: { status: 'COMPLETED' } }), this.db.rating.count(), this.db.quizAttempt.count()
    ]);
    const events = await this.db.interaction.groupBy({ by: ['event'], _count: { event: true } });
    return { courses, users, enrollments, completedEnrollments: completed, completionRate: enrollments ? Math.round(completed/enrollments*100) : 0, ratings, quizAttempts: attempts, interactions: events.map(e => ({ event: e.event, count: e._count.event })) };
  }
}
