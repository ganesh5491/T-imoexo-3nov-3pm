import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FileText, CheckCircle, Shield, Clock } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                <FileText className="w-5 h-5 text-primary-foreground" />
              </div>
              <h1 className="text-2xl font-semibold text-foreground">Document Management System</h1>
            </div>
            <a href="/api/login">
              <Button size="default" data-testid="button-login">
                Sign In
              </Button>
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-4xl font-bold text-foreground mb-6">
            Streamline Your Document Workflows
          </h2>
          <p className="text-xl text-muted-foreground mb-8">
            A secure, role-based system for managing SOPs, forms, and revisions with approval workflows and version control.
          </p>
          <a href="/api/login">
            <Button size="lg" className="text-base" data-testid="button-get-started">
              Get Started
            </Button>
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          <Card className="p-6">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <FileText className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-card-foreground mb-2">Document Creation</h3>
            <p className="text-sm text-muted-foreground">
              Create and upload documents with comprehensive metadata tracking
            </p>
          </Card>

          <Card className="p-6">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <CheckCircle className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-card-foreground mb-2">Approval Workflow</h3>
            <p className="text-sm text-muted-foreground">
              Multi-level approval process with remarks and feedback
            </p>
          </Card>

          <Card className="p-6">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Shield className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-card-foreground mb-2">Access Control</h3>
            <p className="text-sm text-muted-foreground">
              Role-based permissions for creators, approvers, and issuers
            </p>
          </Card>

          <Card className="p-6">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Clock className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-card-foreground mb-2">Version Tracking</h3>
            <p className="text-sm text-muted-foreground">
              Complete version history with automatic archiving
            </p>
          </Card>
        </div>

        <div className="bg-card border border-card-border rounded-xl p-12 text-center">
          <h3 className="text-2xl font-semibold text-card-foreground mb-4">
            Ready to manage your documents?
          </h3>
          <p className="text-muted-foreground mb-6">
            Sign in to access your role-specific dashboard and start managing documents efficiently.
          </p>
          <a href="/api/login">
            <Button size="lg" variant="default" data-testid="button-signin-footer">
              Sign In Now
            </Button>
          </a>
        </div>
      </main>

      <footer className="border-t border-border mt-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <p className="text-center text-sm text-muted-foreground">
            © 2024 Document Management System. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
