import { PrismaClient, Role, Level } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('Student123!', 10);
  const instructorPassword = await bcrypt.hash('Instructor123!', 10);
  const adminPassword = await bcrypt.hash('Admin123!', 10);
  const student = await prisma.user.upsert({ where: { email: 'student@example.com' }, update: {}, create: { email: 'student@example.com', name: 'Demo Student', password, role: Role.STUDENT } });
  const instructor = await prisma.user.upsert({ where: { email: 'instructor@example.com' }, update: {}, create: { email: 'instructor@example.com', name: 'Demo Instructor', password: instructorPassword, role: Role.INSTRUCTOR } });
  await prisma.user.upsert({ where: { email: 'admin@example.com' }, update: {}, create: { email: 'admin@example.com', name: 'Demo Admin', password: adminPassword, role: Role.ADMIN } });
  const data = [
    { title: 'Complete Web Development Bootcamp', subtitle: 'Build modern websites from scratch', description: 'Learn HTML, CSS, JavaScript, React and modern web development through practical projects.', level: Level.BEGINNER, tags: ['web','html','css','javascript','react'], skills: ['HTML','CSS','JavaScript','React'], thumbnail: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=900' },
    { title: 'Python for Data Science', subtitle: 'Analyze data and build useful models', description: 'Learn Python, pandas, data visualization and introductory machine learning.', level: Level.INTERMEDIATE, tags: ['python','data','machine learning'], skills: ['Python','Pandas','Data Analysis'], thumbnail: 'https://images.unsplash.com/photo-1526379095098-d400fd0bf935?w=900' },
    { title: 'UI/UX Design Fundamentals', subtitle: 'Design intuitive digital experiences', description: 'Understand user research, wireframes, prototyping and usability principles.', level: Level.BEGINNER, tags: ['design','figma','ux'], skills: ['UI Design','UX Research','Figma'], thumbnail: 'https://images.unsplash.com/photo-1559028012-481c04fa702d?w=900' },
    { title: 'Cloud & DevOps Essentials', subtitle: 'Deploy and operate modern applications', description: 'Learn cloud fundamentals, containers, CI/CD and deployment workflows.', level: Level.ADVANCED, tags: ['cloud','devops','docker'], skills: ['Cloud','Docker','CI/CD'], thumbnail: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=900' }
  ];
  for (const item of data) {
    const course = await prisma.course.upsert({
      where: { id: item.title.toLowerCase().replace(/[^a-z0-9]+/g,'-') },
      update: {},
      create: { id: item.title.toLowerCase().replace(/[^a-z0-9]+/g,'-'), title: item.title, subtitle: item.subtitle, description: item.description, level: item.level, tags: item.tags, thumbnail: item.thumbnail, authorId: instructor.id,
        lessons: { create: [
          { title: 'Introduction', content: `Welcome to ${item.title}. This lesson introduces the course goals and learning path.`, order: 1, durationSec: 240, videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4' },
          { title: 'Core concepts', content: `Study the key concepts and practise the skills covered in ${item.title}.`, order: 2, durationSec: 360 },
          { title: 'Practical exercise', content: 'Apply what you learned in a short practical exercise.', order: 3, durationSec: 420 }
        ] }
      }
    });
    for (const skillName of item.skills) {
      const skill = await prisma.skill.upsert({ where: { name: skillName }, update: {}, create: { name: skillName } });
      await prisma.courseSkill.upsert({ where: { courseId_skillId: { courseId: course.id, skillId: skill.id } }, update: {}, create: { courseId: course.id, skillId: skill.id } });
    }
    await prisma.quiz.upsert({ where: { id: `${course.id}-quiz` }, update: {}, create: { id: `${course.id}-quiz`, courseId: course.id, title: `${item.title} Quick Quiz`, passPct: 60, items: [
      { q: 'Why is consistent practice important?', options: ['It builds understanding', 'It replaces learning', 'It is unnecessary'], answerIndex: 0 },
      { q: 'What should you do after learning a concept?', options: ['Ignore it', 'Apply it in a practical task', 'Delete your notes'], answerIndex: 1 }
    ] } });
  }
  const first = await prisma.course.findFirst();
  if (first) await prisma.interaction.createMany({ data: [{ userId: student.id, courseId: first.id, event: 'view' }, { userId: student.id, courseId: first.id, event: 'enroll' }], skipDuplicates: true });
}
main().finally(async () => prisma.$disconnect());
