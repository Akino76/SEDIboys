import Head from 'next/head'
import Header from '../components/Header'

export default function Home() {
  return (
    <div>
      <Head>
        <title>SEDIboys</title>
        <meta name="description" content="Basic Next.js + TypeScript site" />
      </Head>
      <Header />
      <main className="container">
        <h1>Welcome to SEDIboys</h1>
        <p>This is a basic Next.js + TypeScript app scaffolded by Copilot.</p>
      </main>
    </div>
  )
}
