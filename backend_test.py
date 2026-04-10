#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime
from typing import Dict, List, Any

class PromptStoreAPITester:
    def __init__(self, base_url="https://prompt-manager-24.preview.emergentagent.com"):
        self.base_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        self.created_resources = {
            'prompts': [],
            'categories': [],
            'tags': []
        }

    def log_test(self, name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
        
        self.test_results.append({
            'name': name,
            'success': success,
            'details': details,
            'response_data': response_data
        })

    def run_test(self, name: str, method: str, endpoint: str, expected_status: int, data: Dict = None, params: Dict = None) -> tuple:
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'PATCH':
                response = requests.patch(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)
            else:
                self.log_test(name, False, f"Unsupported method: {method}")
                return False, {}

            success = response.status_code == expected_status
            response_data = {}
            
            try:
                response_data = response.json() if response.content else {}
            except:
                response_data = {"raw_response": response.text}

            if success:
                self.log_test(name, True, f"Status: {response.status_code}", response_data)
            else:
                self.log_test(name, False, f"Expected {expected_status}, got {response.status_code}. Response: {response.text[:200]}", response_data)

            return success, response_data

        except Exception as e:
            self.log_test(name, False, f"Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test basic API health"""
        return self.run_test("API Health Check", "GET", "", 200)

    def test_stats(self):
        """Test stats endpoint"""
        return self.run_test("Get Stats", "GET", "stats", 200)

    def test_get_categories(self):
        """Test get categories"""
        return self.run_test("Get Categories", "GET", "categories", 200)

    def test_get_tags(self):
        """Test get tags"""
        return self.run_test("Get Tags", "GET", "tags", 200)

    def test_get_prompts(self):
        """Test get prompts"""
        return self.run_test("Get Prompts", "GET", "prompts", 200)

    def test_create_category(self):
        """Test create category"""
        category_data = {
            "name": f"Test Category {datetime.now().strftime('%H%M%S')}",
            "color": "#FF5733",
            "icon": "folder",
            "sort_order": 999
        }
        success, response = self.run_test("Create Category", "POST", "categories", 200, category_data)
        if success and response.get('id'):
            self.created_resources['categories'].append(response['id'])
        return success, response

    def test_create_tag(self):
        """Test create tag"""
        tag_data = {
            "name": f"TestTag{datetime.now().strftime('%H%M%S')}",
            "color": "#33FF57"
        }
        success, response = self.run_test("Create Tag", "POST", "tags", 200, tag_data)
        if success and response.get('id'):
            self.created_resources['tags'].append(response['id'])
        return success, response

    def test_create_prompt(self):
        """Test create prompt"""
        prompt_data = {
            "title": f"Test Prompt {datetime.now().strftime('%H%M%S')}",
            "content": "This is a test prompt content for API testing purposes.",
            "notes": "Test notes",
            "reference_link": "https://example.com",
            "is_favorite": False,
            "tag_ids": []
        }
        
        # Add category if we have one
        if self.created_resources['categories']:
            prompt_data['category_id'] = self.created_resources['categories'][0]
            
        # Add tags if we have them
        if self.created_resources['tags']:
            prompt_data['tag_ids'] = [self.created_resources['tags'][0]]

        success, response = self.run_test("Create Prompt", "POST", "prompts", 200, prompt_data)
        if success and response.get('id'):
            self.created_resources['prompts'].append(response['id'])
        return success, response

    def test_update_prompt(self):
        """Test update prompt"""
        if not self.created_resources['prompts']:
            self.log_test("Update Prompt", False, "No prompts available to update")
            return False, {}
            
        prompt_id = self.created_resources['prompts'][0]
        update_data = {
            "title": f"Updated Test Prompt {datetime.now().strftime('%H%M%S')}",
            "content": "Updated content for testing API functionality.",
            "is_favorite": True
        }
        
        return self.run_test("Update Prompt", "PUT", f"prompts/{prompt_id}", 200, update_data)

    def test_toggle_favorite(self):
        """Test toggle favorite"""
        if not self.created_resources['prompts']:
            self.log_test("Toggle Favorite", False, "No prompts available to toggle")
            return False, {}
            
        prompt_id = self.created_resources['prompts'][0]
        return self.run_test("Toggle Favorite", "PATCH", f"prompts/{prompt_id}/favorite", 200)

    def test_copy_prompt(self):
        """Test copy prompt"""
        if not self.created_resources['prompts']:
            self.log_test("Copy Prompt", False, "No prompts available to copy")
            return False, {}
            
        prompt_id = self.created_resources['prompts'][0]
        success, response = self.run_test("Copy Prompt", "POST", f"prompts/{prompt_id}/copy", 200)
        if success and response.get('id'):
            self.created_resources['prompts'].append(response['id'])
        return success, response

    def test_search_prompts(self):
        """Test search functionality"""
        return self.run_test("Search Prompts", "GET", "search", 200, params={"q": "test"})

    def test_get_prompt_history(self):
        """Test get prompt history"""
        if not self.created_resources['prompts']:
            self.log_test("Get Prompt History", False, "No prompts available for history")
            return False, {}
            
        prompt_id = self.created_resources['prompts'][0]
        return self.run_test("Get Prompt History", "GET", f"prompts/{prompt_id}/history", 200)

    def test_create_variation(self):
        """Test create variation"""
        if not self.created_resources['prompts']:
            self.log_test("Create Variation", False, "No prompts available for variation")
            return False, {}
            
        prompt_id = self.created_resources['prompts'][0]
        variation_data = {
            "variation_name": "Test Variation",
            "content": "This is a test variation of the prompt."
        }
        return self.run_test("Create Variation", "POST", f"prompts/{prompt_id}/variations", 200, variation_data)

    def test_export_json(self):
        """Test export JSON"""
        return self.run_test("Export JSON", "GET", "export/all", 200, params={"format": "json"})

    def test_export_csv(self):
        """Test export CSV"""
        return self.run_test("Export CSV", "GET", "export/all", 200, params={"format": "csv"})

    def test_export_markdown(self):
        """Test export Markdown"""
        return self.run_test("Export Markdown", "GET", "export/all", 200, params={"format": "markdown"})

    def test_delete_prompt(self):
        """Test delete prompt"""
        if not self.created_resources['prompts']:
            self.log_test("Delete Prompt", False, "No prompts available to delete")
            return False, {}
            
        prompt_id = self.created_resources['prompts'].pop()  # Remove from list
        return self.run_test("Delete Prompt", "DELETE", f"prompts/{prompt_id}", 200)

    def test_delete_category(self):
        """Test delete category"""
        if not self.created_resources['categories']:
            self.log_test("Delete Category", False, "No categories available to delete")
            return False, {}
            
        category_id = self.created_resources['categories'].pop()  # Remove from list
        return self.run_test("Delete Category", "DELETE", f"categories/{category_id}", 200)

    def test_delete_tag(self):
        """Test delete tag"""
        if not self.created_resources['tags']:
            self.log_test("Delete Tag", False, "No tags available to delete")
            return False, {}
            
        tag_id = self.created_resources['tags'].pop()  # Remove from list
        return self.run_test("Delete Tag", "DELETE", f"tags/{tag_id}", 200)

    def test_bulk_operations(self):
        """Test bulk operations on prompts"""
        # Create multiple prompts for bulk testing
        prompt_ids = []
        for i in range(3):
            prompt_data = {
                "title": f"Bulk Test Prompt {i+1} {datetime.now().strftime('%H%M%S')}",
                "content": f"This is bulk test prompt {i+1} content.",
                "notes": f"Bulk test notes {i+1}",
                "is_favorite": False,
                "tag_ids": []
            }
            success, response = self.run_test(f"Create Bulk Test Prompt {i+1}", "POST", "prompts", 200, prompt_data)
            if success and response.get('id'):
                prompt_ids.append(response['id'])
                self.created_resources['prompts'].append(response['id'])

        if len(prompt_ids) < 2:
            self.log_test("Bulk Operations", False, "Not enough prompts created for bulk testing")
            return False, {}

        # Test bulk favorite
        bulk_favorite_data = {"ids": prompt_ids[:2]}
        success, _ = self.run_test("Bulk Favorite Prompts", "POST", "prompts/bulk/favorite", 200, bulk_favorite_data)
        
        # Test bulk tag (if we have tags)
        if self.created_resources['tags']:
            bulk_tag_data = {"ids": prompt_ids[:2], "tag_ids": [self.created_resources['tags'][0]]}
            self.run_test("Bulk Tag Prompts", "POST", "prompts/bulk/tag", 200, bulk_tag_data)

        # Test bulk move (if we have categories)
        if self.created_resources['categories']:
            bulk_move_data = {"ids": prompt_ids[:2], "category_id": self.created_resources['categories'][0]}
            self.run_test("Bulk Move Prompts", "POST", "prompts/bulk/move", 200, bulk_move_data)

        # Test bulk delete (use the last prompt)
        bulk_delete_data = {"ids": [prompt_ids[-1]]}
        success, _ = self.run_test("Bulk Delete Prompts", "POST", "prompts/bulk/delete", 200, bulk_delete_data)
        if success:
            # Remove from our tracking since it's deleted
            self.created_resources['prompts'].remove(prompt_ids[-1])

        return True, {}

    def test_category_reorder(self):
        """Test category reordering"""
        if len(self.created_resources['categories']) < 2:
            # Create another category for reorder testing
            category_data = {
                "name": f"Reorder Test Category {datetime.now().strftime('%H%M%S')}",
                "color": "#9933FF",
                "icon": "folder-open",
                "sort_order": 1000
            }
            success, response = self.run_test("Create Second Category for Reorder", "POST", "categories", 200, category_data)
            if success and response.get('id'):
                self.created_resources['categories'].append(response['id'])

        if len(self.created_resources['categories']) >= 2:
            # Test reordering categories
            reorder_data = {
                "items": [
                    {"id": self.created_resources['categories'][0], "sort_order": 1},
                    {"id": self.created_resources['categories'][1], "sort_order": 0}
                ]
            }
            return self.run_test("Reorder Categories", "PATCH", "categories/reorder", 200, reorder_data)
        else:
            self.log_test("Reorder Categories", False, "Not enough categories for reorder testing")
            return False, {}

    def cleanup_remaining_resources(self):
        """Clean up any remaining test resources"""
        print("\n🧹 Cleaning up remaining test resources...")
        
        # Clean up remaining prompts
        for prompt_id in self.created_resources['prompts']:
            try:
                requests.delete(f"{self.base_url}/prompts/{prompt_id}")
                print(f"   Cleaned up prompt: {prompt_id}")
            except:
                pass
                
        # Clean up remaining categories
        for category_id in self.created_resources['categories']:
            try:
                requests.delete(f"{self.base_url}/categories/{category_id}")
                print(f"   Cleaned up category: {category_id}")
            except:
                pass
                
        # Clean up remaining tags
        for tag_id in self.created_resources['tags']:
            try:
                requests.delete(f"{self.base_url}/tags/{tag_id}")
                print(f"   Cleaned up tag: {tag_id}")
            except:
                pass

    def run_all_tests(self):
        """Run all API tests in sequence"""
        print("🚀 Starting Prompt Store API Tests")
        print(f"📍 Testing against: {self.base_url}")
        print("=" * 60)

        # Basic health and data retrieval tests
        self.test_health_check()
        self.test_stats()
        self.test_get_categories()
        self.test_get_tags()
        self.test_get_prompts()

        # Create operations
        self.test_create_category()
        self.test_create_tag()
        self.test_create_prompt()

        # Update operations
        self.test_update_prompt()
        self.test_toggle_favorite()
        self.test_copy_prompt()

        # Search and history
        self.test_search_prompts()
        self.test_get_prompt_history()
        self.test_create_variation()

        # Export functionality
        self.test_export_json()
        self.test_export_csv()
        self.test_export_markdown()

        # Test new bulk operations and category reordering
        self.test_bulk_operations()
        self.test_category_reorder()

        # Delete operations (test these last)
        self.test_delete_prompt()
        self.test_delete_category()
        self.test_delete_tag()

        # Cleanup any remaining resources
        self.cleanup_remaining_resources()

        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return 0
        else:
            print(f"❌ {self.tests_run - self.tests_passed} tests failed")
            print("\nFailed tests:")
            for result in self.test_results:
                if not result['success']:
                    print(f"   - {result['name']}: {result['details']}")
            return 1

def main():
    tester = PromptStoreAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())