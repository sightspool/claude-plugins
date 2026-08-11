export default async function DashboardPage() {
  const projects = [];

  if (projects.length === 0) {
    return <p>No concepts yet.</p>;
  }

  return <ul>{projects.map((project) => <li key={project.id}>{project.name}</li>)}</ul>;
}
