import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, Mail, MessageCircle, Send, Store } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';

const SUPPORT_EMAIL = 'support@dealpass.app';

const Contact = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');
  // Hidden honeypot: a real visitor never sees or fills this field.
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState('');

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // A filled honeypot means a bot: ignore the submission.
    if (website.trim()) return;

    const subject = topic.trim() ? `DealPass contact: ${topic.trim()}` : 'DealPass contact';
    const body = `Name: ${name.trim()}\nEmail: ${email.trim()}\n\n${message.trim()}`;
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setStatus(
      'Your email app should open with the message ready to send. If it does not, email support@dealpass.app directly.'
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4 pl-0 hover:pl-2 transition-all">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>

        <Card>
            <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-2 text-2xl">
                    <Mail className="h-6 w-6 text-primary" /> Contact Us
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-6 text-gray-700 dark:text-gray-300">

                <p>
                    We are happy to help with any question about DealPass, your account, or your
                    business listing. Pick the option below that fits best, or email us directly.
                </p>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <Send className="h-5 w-5 text-primary" /> Send us a message
                    </h2>
                    <p className="mb-4">
                        Fill in the form and we will open your email app with the message ready to send.
                        You can also email{' '}
                        <a href="mailto:support@dealpass.app" className="text-blue-600 underline dark:text-blue-400">
                            support@dealpass.app
                        </a>{' '}
                        directly.
                    </p>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="contact-name">Your name</Label>
                                <Input
                                    id="contact-name"
                                    name="name"
                                    autoComplete="name"
                                    required
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="contact-email">Your email</Label>
                                <Input
                                    id="contact-email"
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="contact-topic">Topic</Label>
                            <Input
                                id="contact-topic"
                                name="topic"
                                placeholder="What is this about? (optional)"
                                value={topic}
                                onChange={(e) => setTopic(e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="contact-message">Message</Label>
                            <Textarea
                                id="contact-message"
                                name="message"
                                rows={6}
                                required
                                placeholder="How can we help?"
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                            />
                        </div>
                        <div className="hidden" aria-hidden="true">
                            <Label htmlFor="contact-website">Website</Label>
                            <Input
                                id="contact-website"
                                name="website"
                                tabIndex={-1}
                                autoComplete="off"
                                value={website}
                                onChange={(e) => setWebsite(e.target.value)}
                            />
                        </div>
                        <Button type="submit">
                            <Send /> Send message
                        </Button>
                        {status && (
                            <p role="status" className="text-sm text-green-700 dark:text-green-400">
                                {status}
                            </p>
                        )}
                    </form>
                </section>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <Mail className="h-5 w-5 text-primary" /> Email support
                    </h2>
                    <p>
                        The best way to reach a person is email: write to{' '}
                        <a href="mailto:support@dealpass.app" className="text-blue-600 underline dark:text-blue-400">
                            support@dealpass.app
                        </a>{' '}
                        and we will get back to you as soon as we can. To help us answer quickly, please
                        include the following where it applies:
                    </p>
                    <ul className="list-disc pl-6 mt-2 space-y-1">
                        <li>The email address on your account, if your question is about your account.</li>
                        <li>The deal or business name and a link to the page, if your question is about a specific offer.</li>
                        <li>A short description of the issue, and a screenshot if that makes it clearer.</li>
                    </ul>
                </section>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <MessageCircle className="h-5 w-5 text-primary" /> Quick answers
                    </h2>
                    <p>
                        Have a quick question? Use the AI Concierge chat in the bottom-right corner of any
                        page. It can answer common questions about deals, credits and redemptions instantly.
                    </p>
                </section>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <Store className="h-5 w-5 text-primary" /> Businesses: report or change an offer
                    </h2>
                    <p>
                        Businesses can ask us to change or remove an offer at any time. Email{' '}
                        <a href="mailto:support@dealpass.app" className="text-blue-600 underline dark:text-blue-400">support@dealpass.app</a>{' '}
                        with a link to the deal and what you would like changed, and we will update it or take it
                        down. If a shopper tells you a deal did not work as described, let us know and we will
                        look into it.
                    </p>
                </section>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <Store className="h-5 w-5 text-primary" /> Businesses: list your business
                    </h2>
                    <p>
                        Want to list your business and publish offers? Post your first deal free from the{' '}
                        <Link to="/post" className="text-blue-600 underline dark:text-blue-400">post a deal</Link> page
                        - posting is free today.
                    </p>
                </section>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">More about DealPass</h2>
                    <p>
                        You can learn more on our{' '}
                        <Link to="/about" className="text-blue-600 underline dark:text-blue-400">About page</Link>, read
                        the{' '}
                        <Link to="/privacy" className="text-blue-600 underline dark:text-blue-400">Privacy Policy</Link>,
                        and see the{' '}
                        <Link to="/terms" className="text-blue-600 underline dark:text-blue-400">Terms of Service</Link>{' '}
                        that apply when you use DealPass.
                    </p>
                </section>

                <div className="pt-6 text-sm text-gray-500">
                    Last Updated: {new Date().toLocaleDateString()}
                </div>
            </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Contact;
