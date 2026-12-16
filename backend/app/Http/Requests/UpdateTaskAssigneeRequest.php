<?php

namespace App\Http\Requests;

use App\Models\Workspace;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateTaskAssigneeRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $workspace = $this->route('workspace');

        return $workspace instanceof Workspace
            && $this->user() !== null
            && $workspace->isOwner($this->user());
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'assignee_id' => [
                'required',
                'integer',
                Rule::exists('workspace_members', 'user_id')
                    ->where('workspace_id', $this->route('workspace')->id),
            ],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'assignee_id.required' => 'Pilih anggota yang akan mengerjakan task.',
            'assignee_id.integer' => 'Pilih anggota yang tersedia.',
            'assignee_id.exists' => 'Pilih anggota dari workspace ini untuk mengerjakan task.',
        ];
    }
}
